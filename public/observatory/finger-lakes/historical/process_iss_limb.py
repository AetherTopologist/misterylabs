#!/usr/bin/env python3
"""
ISS limb analysis & UV/TPS scaffold for `ISS031-E-123071_lrg.jpg`.

Outputs (all written next to the image):
- *_fit_summary.json ............ chosen model + basic residual
- *_normals_overlay.png ......... best-fit curve + normals (top arc)
- *_normals_full.png ............ normals extended across canvas
- *_normals_vectors.csv ......... per-line vectors + angles + adjacency deltas
- *_bestfit_curve.csv ........... sampled points of best-fit curve (ordered)
- *_uv_grid.png ................. iso-v normals + iso-u offset curves
- *_uv_grid_points.csv .......... (family, v, u_px, x_px, y_px, nx, ny, angle_deg)
- *_curvature.csv ............... s_norm, kappa, radius_px, theta_deg
- *_evolute_overlay.png ......... limb + sparse normals + evolute (centers of curvature)
- tps_* (only if control_points.csv exists and has ≥6 rows) :
    - *_tps_summary.json ........ RMSEs (lon/lat, km)
    - *_tps_diagnostics.png ..... control points plotted on image
    - *_coastlines_overlay.png ... if coastlines.geojson is present (warped into image)

CLI:
    python process_iss_limb.py --image ISS031-E-123071_lrg.jpg
    python process_iss_limb.py --image ISS031-E-123071_lrg.jpg --u-offsets -40 -20 0 20 40 80 120 180 240
    python process_iss_limb.py --top-frac 0.45 --no-ellipse

Requires: numpy, pillow, matplotlib, scikit-image, pandas
"""

import argparse, json, math, os, sys
from dataclasses import dataclass
from typing import List, Tuple, Optional

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
from PIL import Image
from skimage import color, exposure, filters

# --------------------------
# Utility: IO & filenames
# --------------------------
def outname(base: str, stem: str, ext: str) -> str:
    root, _ = os.path.splitext(base)
    return f"{root}_{stem}{ext}"

# --------------------------
# Limb detection (top band)
# --------------------------
def detect_limb_points(rgb: np.ndarray, top_frac: float = 0.45) -> np.ndarray:
    """Return Nx2 points: first dark->bright transition per column in top band."""
    h, w, _ = rgb.shape
    band = slice(0, int(top_frac * h))
    sub = rgb[band, :, :]
    hsv = color.rgb2hsv(sub)
    V = hsv[..., 2]
    B = sub[..., 2]
    Veq = exposure.equalize_adapthist(V, clip_limit=0.008)
    Beq = exposure.equalize_adapthist(B, clip_limit=0.008)
    glow = 0.6 * Veq + 0.4 * Beq
    glow = filters.gaussian(glow, sigma=1.0, preserve_range=True)
    thr = filters.threshold_otsu(glow[:, :])
    space = glow < thr * 0.98

    pts = []
    for x in range(0, w, 2):
        col = space[:, x]
        # find first True->False transition (space -> atmosphere)
        trans = np.where((col[:-1]) & (~col[1:]))[0]
        if len(trans) == 0:
            continue
        y = trans[0] + 1
        pts.append((x, y))
    return np.array(pts, float)

# --------------------------
# Model fitting
# --------------------------
def fit_circle_ls(x: np.ndarray, y: np.ndarray):
    A = np.c_[x, y, np.ones_like(x)]
    b = -(x**2 + y**2)
    sol, *_ = np.linalg.lstsq(A, b, rcond=None)
    A1, B1, C1 = sol
    xc, yc = -A1 / 2.0, -B1 / 2.0
    R = math.sqrt(max((A1 * A1 + B1 * B1) / 4.0 - C1, 1e-9))
    resid = np.abs(np.hypot(x - xc, y - yc) - R)
    return (xc, yc, R), resid

def fit_parabola(x: np.ndarray, y: np.ndarray):
    # y = a x^2 + b x + c
    X = np.c_[x * x, x, np.ones_like(x)]
    coeff, *_ = np.linalg.lstsq(X, y, rcond=None)
    a, b, c = coeff
    yhat = a * x * x + b * x + c
    resid = np.abs(y - yhat)
    return (a, b, c), resid

# Optional ellipse (Fitzgibbon '99 direct conic, light regularization)
def fit_ellipse_conic(x: np.ndarray, y: np.ndarray, lam: float = 1e-6):
    D1 = np.vstack([x * x, x * y, y * y]).T
    D2 = np.vstack([x, y, np.ones_like(x)]).T
    S1 = D1.T @ D1 + lam * np.eye(3)
    S2 = D1.T @ D2
    S3 = D2.T @ D2 + lam * np.eye(3)
    C1 = np.zeros((3, 3)); C1[0, 2] = C1[2, 0] = 2; C1[1, 1] = -1
    try:
        M = np.linalg.inv(S3) @ S2.T @ np.linalg.inv(S1) @ C1 @ np.linalg.inv(S1) @ S2 @ np.linalg.inv(S3)
        eigvals, eigvecs = np.linalg.eig(M)
        idx = np.flatnonzero(eigvals > 0)
        if len(idx) == 0:
            return None, None
        a2 = eigvecs[:, idx[0]]
        a = -np.linalg.inv(S1) @ S2 @ a2
        A, B, C = a[0], a[1], a[2]
        D, E, F = a2[0], a2[1], a2[2]
        resid = np.abs(A * x * x + B * x * y + C * y * y + D * x + E * y + F)
        return (A, B, C, D, E, F), resid
    except np.linalg.LinAlgError:
        return None, None

def huber_score(r: np.ndarray, delta: float = 2.0) -> float:
    r = np.asarray(r, float)
    m = np.abs(r) <= delta
    return (np.where(m, 0.5 * r * r, delta * (np.abs(r) - 0.5 * delta))).mean()

@dataclass
class FitResult:
    mode: str
    model: Tuple[float, ...]
    resid_mean: float

def choose_best_model(pts: np.ndarray, try_ellipse: bool = True) -> FitResult:
    (xc, yc, R), rc = fit_circle_ls(pts[:, 0], pts[:, 1])
    score_c = huber_score(rc, 2.0)
    best = FitResult("circle", (float(xc), float(yc), float(R)), float(rc.mean()))

    (a, b, c), rp = fit_parabola(pts[:, 0], pts[:, 1])
    score_p = huber_score(rp, 2.0)
    if score_p < score_c * 0.98:
        best = FitResult("parabola", (float(a), float(b), float(c)), float(rp.mean()))

    if try_ellipse:
        conic, re = fit_ellipse_conic(pts[:, 0], pts[:, 1])
        if conic is not None:
            score_e = huber_score(re * 3000.0, 2.0)  # rescale algebraic residual
            if score_e < min(score_c, score_p) * 0.90:
                best = FitResult("ellipse", tuple(float(v) for v in conic), float(re.mean()))

    return best

# --------------------------
# Geometry helpers
# --------------------------
def extend_line_to_canvas(p0, v, w, h):
    """Return two endpoints where the infinite line hits the image bounds."""
    x0, y0 = p0; vx, vy = v
    ts = []
    if abs(vx) > 1e-9: ts += [(0 - x0) / vx, (w - x0) / vx]
    if abs(vy) > 1e-9: ts += [(0 - y0) / vy, (h - y0) / vy]
    pts = []
    for t in ts:
        x = x0 + vx * t; y = y0 + vy * t
        if -1e-6 <= x <= w + 1e-6 and -1e-6 <= y <= h + 1e-6:
            pts.append((x, y))
    if len(pts) < 2:
        return None
    # farthest pair
    best, bestd = None, -1
    for i in range(len(pts)):
        for j in range(i + 1, len(pts)):
            d = (pts[i][0] - pts[j][0]) ** 2 + (pts[i][1] - pts[j][1]) ** 2
            if d > bestd:
                bestd = d; best = (pts[i], pts[j])
    return best

def min_angle(a, b):
    d = abs(a - b); 
    return min(d, 180.0 - d)

# --------------------------
# Sample curve + normals
# --------------------------
def sample_curve_and_normals(mode: str, model: Tuple[float, ...], w: int, h: int,
                             num: int = 24, ycap: Optional[float] = None):
    curve_pts = []; lines = []
    if mode == "parabola":
        a, b, c = model
        xs = np.linspace(50, w - 50, num)
        for x in xs:
            y = a * x * x + b * x + c
            if ycap is not None and y > ycap: 
                continue
            dy = 2 * a * x + b
            nx, ny = -dy, 1.0
            L = math.hypot(nx, ny) + 1e-9; nx /= L; ny /= L
            seg = extend_line_to_canvas((x, y), (nx, ny), w, h)
            if not seg: 
                continue
            (xA, yA), (xB, yB) = seg
            ang = (math.degrees(math.atan2(ny, nx)) + 360) % 180
            curve_pts.append((x, y))
            lines.append((xA, yA, xB, yB, x, y, nx, ny, ang))
    elif mode == "circle":
        xc, yc, R = model
        x_min = max(0, xc - R); x_max = min(w - 1, xc + R)
        xs = np.linspace(x_min + 1, x_max - 1, num)
        for x in xs:
            disc = R * R - (x - xc) * (x - xc)
            if disc <= 0: 
                continue
            y1 = yc - math.sqrt(disc); y2 = yc + math.sqrt(disc)
            y = y1 if y1 < y2 else y2
            if ycap is not None and y > ycap: 
                continue
            nx, ny = (xc - x, yc - y)
            L = math.hypot(nx, ny) + 1e-9; nx /= L; ny /= L
            seg = extend_line_to_canvas((x, y), (nx, ny), w, h)
            if not seg: 
                continue
            (xA, yA), (xB, yB) = seg
            ang = (math.degrees(math.atan2(ny, nx)) + 360) % 180
            curve_pts.append((x, y))
            lines.append((xA, yA, xB, yB, x, y, nx, ny, ang))
    else:  # ellipse (implicit conic)
        A, B, C, D, E, F = model
        M = np.array([[2 * A, B], [B, 2 * C]], float)
        bvec = -np.array([D, E], float)
        try:
            cx, cy = np.linalg.solve(M, bvec)
        except np.linalg.LinAlgError:
            return [], []
        angs = np.linspace(0, 2 * np.pi, 900)
        pts = []
        for th in angs:
            ux, uy = math.cos(th), math.sin(th)
            a = A * ux * ux + B * ux * uy + C * uy * uy
            bq = 2 * A * cx * ux + B * (cx * uy + cy * ux) + 2 * C * cy * uy + D * ux + E * uy
            cc = A * cx * cx + B * cx * cy + C * cy * cy + D * cx + E * cy + F
            disc = bq * bq - 4 * a * cc
            if a == 0 or disc <= 0: 
                continue
            t = (-bq + math.sqrt(disc)) / (2 * a)
            x = cx + t * ux; y = cy + t * uy
            if ycap is not None and y > ycap: 
                continue
            pts.append((x, y))
        pts = np.array(pts)
        if len(pts) == 0: 
            return [], []
        idxs = np.linspace(0, len(pts) - 1, num).astype(int)
        for i in idxs:
            x, y = pts[i]
            gx = 2 * A * x + B * y + D
            gy = B * x + 2 * C * y + E
            L = math.hypot(gx, gy) + 1e-9; nx, ny = gx / L, gy / L
            seg = extend_line_to_canvas((x, y), (nx, ny), w, h)
            if not seg: 
                continue
            (xA, yA), (xB, yB) = seg
            ang = (math.degrees(math.atan2(ny, nx)) + 360) % 180
            curve_pts.append((x, y))
            lines.append((xA, yA, xB, yB, x, y, nx, ny, ang))
    return np.array(curve_pts), lines

# --------------------------
# UV grid
# --------------------------
def build_uv_grid(mode, model, w, h, u_offsets_px: List[float], n_v: int = 60, ycap: float = 0.55):
    if mode == "parabola":
        a, b, c = model
        xs = np.linspace(0, w - 1, n_v)
        ys = a * xs * xs + b * xs + c
        dyp = 2 * a * xs + b
        nx, ny = -dyp, np.ones_like(dyp)
        L = np.hypot(nx, ny) + 1e-9; nx /= L; ny /= L
    elif mode == "circle":
        xc, yc, R = model
        x_min = max(0, xc - R); x_max = min(w - 1, xc + R)
        xs = np.linspace(x_min, x_max, n_v)
        disc = np.maximum(0.0, R * R - (xs - xc) * (xs - xc))
        ys = yc - np.sqrt(disc)
        nx, ny = (xc - xs), (yc - ys)
        L = np.hypot(nx, ny) + 1e-9; nx /= L; ny /= L
    else:
        raise RuntimeError("UV grid currently supports parabola/circle.")

    mask = (ys >= 0) & (ys <= ycap * h)
    xs, ys, nx, ny = xs[mask], ys[mask], nx[mask], ny[mask]

    # arc-length parameter v∈[0,1]
    ds = np.hypot(np.diff(xs), np.diff(ys))
    s = np.concatenate([[0], np.cumsum(ds)])
    v = s / (s[-1] if s[-1] > 0 else 1.0)

    # collect grid records
    recs = []
    # iso-v normals across canvas
    for i in range(len(xs)):
        x0, y0 = xs[i], ys[i]; vx, vy = nx[i], ny[i]
        angle = (math.degrees(math.atan2(vy, vx)) + 360) % 180
        recs.append({"family": "iso-v", "v": float(v[i]), "u_px": 0.0, "x_px": float(x0),
                     "y_px": float(y0), "nx": float(vx), "ny": float(vy), "angle_deg": float(angle)})
    # iso-u offset curves
    for u in u_offsets_px:
        x_off = xs + nx * u
        y_off = ys + ny * u
        m2 = (x_off >= 0) & (x_off <= w - 1) & (y_off >= 0) & (y_off <= h - 1)
        for X, Y, VV in zip(x_off[m2], y_off[m2], v[m2]):
            recs.append({"family": "iso-u", "v": float(VV), "u_px": float(u), "x_px": float(X),
                         "y_px": float(Y), "nx": np.nan, "ny": np.nan, "angle_deg": np.nan})
    return pd.DataFrame(recs), xs, ys, nx, ny, v

# --------------------------
# TPS (thin-plate spline)
# --------------------------
def _U(r2):
    with np.errstate(divide="ignore", invalid="ignore"):
        out = r2 * np.log(r2 + 1e-300)
    out[r2 == 0] = 0.0
    return out

def tps_fit(ctrl_xy: np.ndarray, values: np.ndarray, lam: float = 1e-3):
    N = ctrl_xy.shape[0]
    dx = ctrl_xy[:, None, 0] - ctrl_xy[None, :, 0]
    dy = ctrl_xy[:, None, 1] - ctrl_xy[None, :, 1]
    r2 = dx * dx + dy * dy
    K = _U(r2)
    P = np.c_[np.ones((N, 1)), ctrl_xy]
    A = np.zeros((N + 3, N + 3), dtype=float)
    A[:N, :N] = K + lam * np.eye(N)
    A[:N, N:] = P
    A[N:, :N] = P.T
    b = np.zeros(N + 3, dtype=float)
    b[:N] = values
    sol = np.linalg.solve(A, b)
    w = sol[:N]; a = sol[N:]
    return w, a

def tps_eval(ctrl_xy: np.ndarray, w: np.ndarray, a: np.ndarray, query_xy: np.ndarray):
    dx = query_xy[:, None, 0] - ctrl_xy[None, :, 0]
    dy = query_xy[:, None, 1] - ctrl_xy[None, :, 1]
    r2 = dx * dx + dy * dy
    K = _U(r2)
    P = np.c_[np.ones((query_xy.shape[0], 1)), query_xy]
    return K.dot(w) + P.dot(a)

def tps_fit_bidir(xy_img: np.ndarray, lonlat: np.ndarray, lam: float = 1e-3):
    w_lon, a_lon = tps_fit(xy_img, lonlat[:, 0], lam)
    w_lat, a_lat = tps_fit(xy_img, lonlat[:, 1], lam)
    w_x, a_x = tps_fit(lonlat, xy_img[:, 0], lam)
    w_y, a_y = tps_fit(lonlat, xy_img[:, 1], lam)
    return {"fwd": {"ctrl": xy_img, "w_lon": w_lon, "a_lon": a_lon, "w_lat": w_lat, "a_lat": a_lat},
            "inv": {"ctrl": lonlat, "w_x": w_x, "a_x": a_x, "w_y": w_y, "a_y": a_y}}

def tps_eval_fwd(model, query_xy):
    ctrl = model["fwd"]["ctrl"]
    lon = tps_eval(ctrl, model["fwd"]["w_lon"], model["fwd"]["a_lon"], query_xy)
    lat = tps_eval(ctrl, model["fwd"]["w_lat"], model["fwd"]["a_lat"], query_xy)
    return np.c_[lon, lat]

def tps_eval_inv(model, query_lonlat):
    ctrl = model["inv"]["ctrl"]
    x = tps_eval(ctrl, model["inv"]["w_x"], model["inv"]["a_x"], query_lonlat)
    y = tps_eval(ctrl, model["inv"]["w_y"], model["inv"]["a_y"], query_lonlat)
    return np.c_[x, y]

# --------------------------
# Curvature & evolute
# --------------------------
def curvature_and_evolute(mode, model, w, h, n=300, ycap=0.6):
    if mode == "parabola":
        a, b, c = model[:3]
        xs = np.linspace(0, w - 1, n)
        ys = a * xs * xs + b * xs + c
        m = (ys >= 0) & (ys <= ycap * h)
        xs, ys = xs[m], ys[m]
        yp = 2 * a * xs + b
        ypp = 2 * a + 1e-12
        kappa_signed = ypp / np.power(1 + yp * yp, 1.5)
        kappa = np.abs(kappa_signed)
        theta = np.degrees(np.arctan(yp))
        coeff = (1 + yp * yp) / ypp
        cx = xs - yp * coeff
        cy = ys + coeff
    elif mode == "circle":
        xc, yc, R = model[:3]
        x_min, x_max = max(0, xc - R), min(w - 1, xc + R)
        xs = np.linspace(x_min, x_max, n)
        disc = np.maximum(0.0, R * R - (xs - xc) * (xs - xc))
        ys = yc - np.sqrt(disc)
        m = (ys >= 0) & (ys <= ycap * h)
        xs, ys = xs[m], ys[m]
        kappa = np.full_like(xs, 1.0 / (R if R != 0 else 1e-9), dtype=float)
        theta = np.degrees(np.arctan2(np.gradient(ys), np.gradient(xs)))
        cx = np.full_like(xs, xc); cy = np.full_like(xs, yc)
    else:
        raise RuntimeError("Curvature currently supports parabola/circle.")
    # arc-length
    ds = np.hypot(np.diff(xs), np.diff(ys))
    s = np.concatenate([[0], np.cumsum(ds)])
    s_norm = s / (s[-1] if s[-1] > 0 else 1.0)
    return xs, ys, kappa, theta, cx, cy, s_norm

# --------------------------
# Main
# --------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--image", default="ISS031-E-123071_lrg.jpg", help="Input image in same folder")
    ap.add_argument("--top-frac", type=float, default=0.45, help="Top band fraction for limb detection")
    ap.add_argument("--no-ellipse", action="store_true", help="Disable ellipse attempt (parabola/circle only)")
    ap.add_argument("--num-normals", type=int, default=24, help="How many normals to draw/sample")
    ap.add_argument("--u-offsets", type=float, nargs="*", default=[-40, -20, 0, 20, 40, 80, 120, 180, 240],
                    help="Pixel offsets for iso-u curves (positive toward space)")
    ap.add_argument("--coastlines", default="coastlines.geojson", help="Optional GeoJSON for coastline overlay")
    args = ap.parse_args()

    img_path = args.image
    if not os.path.exists(img_path):
        print(f"ERROR: {img_path} not found"); sys.exit(1)

    # load image
    img = Image.open(img_path).convert("RGB")
    arr = np.asarray(img).astype(np.float32) / 255.0
    h, w, _ = arr.shape

    # limb points
    pts = detect_limb_points(arr, top_frac=args.top_frac)
    if len(pts) > 20:
        yq1, yq3 = np.quantile(pts[:, 1], [0.1, 0.9])
        pts = pts[(pts[:, 1] >= yq1) & (pts[:, 1] <= yq3)]
    if len(pts) < 12:
        print("ERROR: not enough limb points detected. Try adjusting --top-frac"); sys.exit(1)

    # choose model
    fit = choose_best_model(pts, try_ellipse=(not args.no_ellipse))
    fit_json = outname(img_path, "fit_summary", ".json")
    with open(fit_json, "w") as f:
        json.dump({"mode": fit.mode, "model": list(fit.model), "resid_mean_px": fit.resid_mean,
                   "image_width_px": w, "image_height_px": h}, f, indent=2)
    print(f"[fit] {fit.mode} → {fit_json}")

    # sample curve + normals (top arc)
    curve_pts, lines = sample_curve_and_normals(fit.mode, fit.model, w, h, num=args.num_normals, ycap=0.55 * h)
    cols = ["xA","yA","xB","yB","x0","y0","nx","ny","angle_deg"]
    df_lines = pd.DataFrame(lines, columns=cols).sort_values("x0").reset_index(drop=True)
    # adjacency deltas
    adj_left, adj_right, adj_mean = [], [], []
    for i in range(len(df_lines)):
        if i == 0 or i == len(df_lines) - 1:
            adj_left.append(None); adj_right.append(None); adj_mean.append(None)
        else:
            L = min_angle(df_lines.loc[i, "angle_deg"], df_lines.loc[i - 1, "angle_deg"])
            R = min_angle(df_lines.loc[i, "angle_deg"], df_lines.loc[i + 1, "angle_deg"])
            adj_left.append(L); adj_right.append(R); adj_mean.append(0.5 * (L + R))
    df_lines["adj_left_deg"] = adj_left
    df_lines["adj_right_deg"] = adj_right
    df_lines["adj_mean_deg"] = adj_mean
    df_lines.to_csv(outname(img_path, "normals_vectors", ".csv"), index=False)

    # save best-fit curve
    if len(curve_pts) > 0:
        pd.DataFrame(curve_pts, columns=["x_curve", "y_curve"]).to_csv(outname(img_path, "bestfit_curve", ".csv"), index=False)

    # overlay: curve + normals (top arc)
    fig, ax = plt.subplots(figsize=(10, 6))
    ax.imshow(arr)
    if len(curve_pts) > 0:
        cp = np.array(curve_pts)
        ax.plot(cp[:,0], cp[:,1], linewidth=2.5, label=f"Best-fit {fit.mode}")
    for _, r in df_lines.iterrows():
        ax.plot([r.xA, r.xB], [r.yA, r.yB], linewidth=1.5)
    ax.set_xlim(0, w); ax.set_ylim(h, 0)
    ax.set_title(f"Best-fit limb ({fit.mode}) with full normals + adjacency deltas")
    ax.legend(loc="lower right", fontsize=8)
    plt.tight_layout()
    plt.savefig(outname(img_path, "normals_full", ".png"), dpi=160)
    plt.close(fig)

    # UV grid
    df_uv, xs, ys, nx, ny, v = build_uv_grid(fit.mode, fit.model, w, h, args.u_offsets, n_v=60, ycap=0.55)
    df_uv.to_csv(outname(img_path, "uv_grid_points", ".csv"), index=False)
    # UV overlay
    fig, ax = plt.subplots(figsize=(10, 6))
    ax.imshow(arr)
    # draw iso-v lines
    for i in range(len(xs)):
        x0, y0 = xs[i], ys[i]; vx, vy = nx[i], ny[i]
        seg = extend_line_to_canvas((x0, y0), (vx, vy), w, h)
        if seg:
            (xA, yA), (xB, yB) = seg
            ax.plot([xA, xB], [yA, yB], linewidth=0.9)
    # draw iso-u curves
    for u in args.u_offsets:
        x_off = xs + nx * u
        y_off = ys + ny * u
        m2 = (x_off >= 0) & (x_off <= w - 1) & (y_off >= 0) & (y_off <= h - 1)
        if m2.sum() > 1:
            ax.plot(x_off[m2], y_off[m2], linewidth=1.1)
    ax.set_xlim(0, w); ax.set_ylim(h, 0)
    ax.set_title(f"UV-style grid (mode: {fit.mode}) — iso-v normals & iso-u offsets")
    plt.tight_layout()
    plt.savefig(outname(img_path, "uv_grid", ".png"), dpi=160)
    plt.close(fig)

    # curvature & evolute
    xs_c, ys_c, kappa, theta, cx, cy, s_norm = curvature_and_evolute(fit.mode, fit.model, w, h, n=300, ycap=0.6)
    pd.DataFrame({
        "s_norm": s_norm, "x_px": xs_c, "y_px": ys_c,
        "kappa_px_inv": kappa, "radius_px": 1.0 / np.where(kappa > 1e-12, kappa, 1e12),
        "theta_deg": theta
    }).to_csv(outname(img_path, "curvature", ".csv"), index=False)

    fig, ax = plt.subplots(figsize=(10, 6))
    ax.imshow(arr)
    ax.plot(xs_c, ys_c, linewidth=2.0, label=f"Limb ({fit.mode})")
    # sparse normals
    for i in np.linspace(0, len(xs_c) - 1, 18).astype(int):
        if fit.mode == "parabola":
            a, b, c = fit.model[:3]
            yp = 2 * a * xs_c[i] + b
            nx0, ny0 = -yp, 1.0
            L = math.hypot(nx0, ny0) + 1e-9; nx0 /= L; ny0 /= L
        else:
            nx0, ny0 = (fit.model[0] - xs_c[i], fit.model[1] - ys_c[i])
            L = math.hypot(nx0, ny0) + 1e-9; nx0 /= L; ny0 /= L
        ax.plot([xs_c[i], xs_c[i] + nx0 * 140.0], [ys_c[i], ys_c[i] + ny0 * 140.0], linewidth=1.2)
    ax.plot(cx, cy, linewidth=1.5, label="Evolute (centers of curvature)")
    ax.set_xlim(0, w); ax.set_ylim(h, 0)
    ax.set_title("Limb curvature & evolute")
    ax.legend(loc="lower right", fontsize=8)
    plt.tight_layout()
    plt.savefig(outname(img_path, "evolute_overlay", ".png"), dpi=160)
    plt.close(fig)

    # Optional TPS georegistration
    ctrl_csv = os.path.join(os.path.dirname(img_path), "control_points.csv")
    coast_gj = os.path.join(os.path.dirname(img_path), args.coastlines)
    summary = {"ran": False, "message": "No control_points.csv or insufficient rows (need ≥6)."}
    if os.path.exists(ctrl_csv):
        dfc = pd.read_csv(ctrl_csv)
        mask = dfc[["x_px","y_px","lon_deg","lat_deg"]].apply(pd.to_numeric, errors="coerce").notnull().all(axis=1)
        dfc = dfc[mask]
        if len(dfc) >= 6:
            xy = dfc[["x_px","y_px"]].to_numpy(float)
            lonlat = dfc[["lon_deg","lat_deg"]].to_numpy(float)
            model = tps_fit_bidir(xy, lonlat, lam=1e-3)
            pred_ll = tps_eval_fwd(model, xy)
            lon_err = pred_ll[:,0] - lonlat[:,0]
            lat_err = pred_ll[:,1] - lonlat[:,1]
            # haversine km
            R_earth = 6371.0
            dlat = np.radians(lat_err)
            dlon = np.radians(lon_err)
            a = np.sin(dlat/2)**2 + np.cos(np.radians(lonlat[:,1])) * np.cos(np.radians(pred_ll[:,1])) * np.sin(dlon/2)**2
            c = 2*np.arctan2(np.sqrt(a), np.sqrt(1-a))
            dist_km = R_earth * c
            summary = {
                "ran": True,
                "n_points": int(len(dfc)),
                "rmse_lon_deg": float(np.sqrt(np.mean(lon_err**2))),
                "rmse_lat_deg": float(np.sqrt(np.mean(lat_err**2))),
                "rmse_geo_km": float(np.sqrt(np.mean(dist_km**2))),
            }
            with open(outname(img_path, "tps_summary", ".json"), "w") as f:
                json.dump(summary, f, indent=2)
            # diagnostics: points on image
            fig, ax = plt.subplots(figsize=(10,6))
            ax.imshow(arr)
            ax.scatter(xy[:,0], xy[:,1], s=30)
            for i,(x,y) in enumerate(xy):
                ax.text(x+4, y-4, str(i+1), fontsize=8)
            ax.set_xlim(0,w); ax.set_ylim(h,0)
            ax.set_title("Control points (numbers = row indices)")
            plt.tight_layout()
            plt.savefig(outname(img_path, "tps_diagnostics", ".png"), dpi=160)
            plt.close(fig)
            # optional coastline overlay
            if os.path.exists(coast_gj):
                try:
                    import json as _json
                    with open(coast_gj, "r") as f:
                        gj = _json.load(f)
                    paths = []
                    def handle_geom(g):
                        if not g: return
                        gt = g.get("type")
                        if gt == "LineString":
                            paths.append(g["coordinates"])
                        elif gt == "MultiLineString":
                            paths.extend(g["coordinates"])
                        elif gt == "Polygon":
                            paths.extend(g["coordinates"])
                        elif gt == "MultiPolygon":
                            for poly in g["coordinates"]:
                                paths.extend(poly)
                    if gj.get("type") == "FeatureCollection":
                        for feat in gj["features"]:
                            handle_geom(feat.get("geometry"))
                    else:
                        handle_geom(gj.get("geometry", gj))
                    fig, ax = plt.subplots(figsize=(10,6))
                    ax.imshow(arr)
                    for coords in paths:
                        arrLL = np.array(coords, dtype=float)[:, :2]  # lon,lat
                        XY = tps_eval_inv(model, arrLL)
                        ax.plot(XY[:,0], XY[:,1], linewidth=0.6)
                    ax.set_xlim(0,w); ax.set_ylim(h,0)
                    ax.set_title("Coastlines warped into image by inverse TPS")
                    plt.tight_layout()
                    plt.savefig(outname(img_path, "coastlines_overlay", ".png"), dpi=160)
                    plt.close(fig)
                except Exception as e:
                    print(f"[tps] Coastline overlay skipped: {e}")

    print("[done]")
    print(f"Outputs written next to {img_path}")

if __name__ == "__main__":
    main()
