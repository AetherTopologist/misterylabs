#!/usr/bin/env python3
"""
Control Points Picker (v3.3)

- Left: photo (click to capture x,y)
- Right/top: reference map with bundled mini-coastlines (click to capture lon/lat)
- Right/bottom: controls (textboxes/buttons) + a separate, scrollable control-points list
- "Warp Graticule" button shells out to `warp_graticule_overlay.py` with your CSV
- "Zoom map" frames the map to your current lon/lat points
- "Auto-range" fills lon/lat bounds for the warp from your points
"""

import argparse, os, json, sys, subprocess, platform, time
import numpy as np
import pandas as pd
from PIL import Image
import matplotlib.pyplot as plt
from matplotlib.widgets import TextBox, Button

# -----------------------------------------------------------------------------
# Bundled, tiny public-domain coastline sketch (coarse but helpful for context)
# -----------------------------------------------------------------------------
BUNDLED_COAST = {
    "type": "FeatureCollection",
    "features": [
        {"type":"Feature","properties":{"name":"NA_west"},
         "geometry":{"type":"LineString","coordinates":[
            [-168,71],[-150,60],[-135,57],[-125,50],[-122,47],[-124,41],[-122,36],[-118,34],
            [-116,32],[-112,31],[-108,31],[-106,30],[-104,29],[-100,28],[-96,28],[-94,28]
        ]}},
        {"type":"Feature","properties":{"name":"Gulf_to_Florida"},
         "geometry":{"type":"LineString","coordinates":[
            [-94,28],[-90,29],[-88,30],[-86,30],[-84,29],[-82,28],[-81,27],[-80.2,26],
            [-80,25.5],[-80,26.5],[-80,28.5],[-80,30],[-81,31],[-82,31.5],[-83,31.7]
        ]}},
        {"type":"Feature","properties":{"name":"US_east"},
         "geometry":{"type":"LineString","coordinates":[
            [-83,31.7],[-82,32.5],[-81,33.5],[-80,34.5],[-79,35.5],[-78,36.5],[-77,37.5],
            [-76,38.5],[-75,39.5],[-74.5,40.3],[-74,40.8],[-73,41.4],[-72,41.8],[-70,42.6],
            [-69,43.2],[-67,44.2],[-66,45.2],[-66,46.5],[-66,47.5],[-67,49.0]
        ]}},
        {"type":"Feature","properties":{"name":"Lake_Ontario"},
         "geometry":{"type":"LineString","coordinates":[
            [-79.8,43.2],[-78.9,43.2],[-77.9,43.3],[-76.8,43.4],[-76.2,43.4],[-77.1,43.2],
            [-78.4,43.1],[-79.3,43.1],[-79.8,43.2]
        ]}},
        {"type":"Feature","properties":{"name":"Lake_Erie"},
         "geometry":{"type":"LineString","coordinates":[
            [-83.3,41.8],[-82.0,41.8],[-80.9,41.7],[-79.9,41.7],[-79.4,41.9],[-80.6,42.0],
            [-82.1,42.2],[-83.1,42.2],[-83.3,41.8]
        ]}},
        {"type":"Feature","properties":{"name":"Lake_Huron"},
         "geometry":{"type":"LineString","coordinates":[
            [-84.8,45.3],[-84.0,45.0],[-83.2,44.8],[-82.3,44.9],[-81.7,45.3],[-81.6,45.8],
            [-82.2,46.1],[-83.0,46.2],[-84.0,46.0],[-84.8,45.3]
        ]}}
    ]
}

def draw_geojson(ax, geojson):
    """Very small helper to draw linework from a GeoJSON-like object."""
    def handle(g, out):
        if not g: return
        t = g.get("type")
        if t == "LineString": out.append(g["coordinates"])
        elif t == "MultiLineString": out.extend(g["coordinates"])
        elif t == "Polygon": out.extend(g["coordinates"])
        elif t == "MultiPolygon":
            for poly in g["coordinates"]: out.extend(poly)

    paths = []
    if geojson.get("type") == "FeatureCollection":
        for feat in geojson.get("features", []):
            handle(feat.get("geometry"), paths)
    else:
        handle(geojson.get("geometry", geojson), paths)

    for coords in paths:
        arr = np.asarray(coords, float)
        if arr.ndim == 2 and arr.shape[1] >= 2:
            ax.plot(arr[:,0], arr[:,1], color="0.15", linewidth=1.2, alpha=0.9, zorder=-1)

# -----------------------------------------------------------------------------
# CLI
# -----------------------------------------------------------------------------
ap = argparse.ArgumentParser()
ap.add_argument("--image", required=True, help="Input photo (e.g., ISS031-E-123071_lrg.jpg)")
ap.add_argument("--csv",   default="control_points.csv", help="CSV to load/save")
ap.add_argument("--coastlines", default=None, help="Optional full-resolution GeoJSON to draw on the map")
args = ap.parse_args()

# -----------------------------------------------------------------------------
# Data model
# -----------------------------------------------------------------------------
rows = []                  # list of dicts: {name, x_px, y_px, lon_deg, lat_deg}
selected_idx = None
pending_xy = None          # (x,y) captured from image, waiting to be added
ctrl_artists = []          # map scatter/line we add and later remove
list_offset = 0
MAX_LIST_LINES = 11

def load_csv(path):
    global rows
    if os.path.exists(path):
        df = pd.read_csv(path)
        cols = ["name","x_px","y_px","lon_deg","lat_deg"]
        df = df[[c for c in cols if c in df.columns]]
        for c in ["x_px","y_px","lon_deg","lat_deg"]:
            if c in df.columns: df[c] = pd.to_numeric(df[c], errors="coerce")
        rows = df.to_dict(orient="records")
    else:
        rows = []

def save_csv(path):
    pd.DataFrame(rows, columns=["name","x_px","y_px","lon_deg","lat_deg"]).to_csv(path, index=False)

# -----------------------------------------------------------------------------
# Figure layout
# -----------------------------------------------------------------------------
plt.rcParams.update({"figure.figsize": (18, 10), "font.size": 10})
fig = plt.figure(constrained_layout=False)
fig.canvas.manager.set_window_title("Control Points Picker (v3.3)")

outer = fig.add_gridspec(1, 2, width_ratios=[3.7, 2.3], wspace=0.03)
ax_img = fig.add_subplot(outer[0,0])
right  = outer[0,1].subgridspec(2,1, height_ratios=[1.25, 1.0], hspace=0.08)
ax_map = fig.add_subplot(right[0,0])

# bottom area split into controls (top) and list (bottom)
ui_gs   = right[1,0].subgridspec(2,1, height_ratios=[0.72, 0.28], hspace=0.04)
ax_ctrl = fig.add_subplot(ui_gs[0,0]); ax_ctrl.set_axis_off()
ax_list = fig.add_subplot(ui_gs[1,0]); ax_list.set_axis_off()

# ---- Left: image
img = Image.open(args.image).convert("RGB")
W, H = img.size
ax_img.set_title(os.path.basename(args.image), pad=8)
ax_img.imshow(img); ax_img.set_xlim(0, W); ax_img.set_ylim(H, 0)
ax_img.set_xticks([]); ax_img.set_yticks([])
scat = ax_img.scatter([], [], s=32, color="deepskyblue")
scat.set_offsets(np.empty((0,2)))
labels = []

# ---- Right/top: map
ax_map.set_title("Reference map (click to capture lon/lat)")
ax_map.set_xlim(-180, 180); ax_map.set_ylim(-90, 90)
ax_map.set_xlabel("Longitude (°)"); ax_map.set_ylabel("Latitude (°)")
ax_map.grid(True, linestyle=":", linewidth=0.6, alpha=0.6)
if args.coastlines and os.path.exists(args.coastlines):
    with open(args.coastlines, "r") as f: gj = json.load(f)
    draw_geojson(ax_map, gj)
else:
    draw_geojson(ax_map, BUNDLED_COAST)

def refresh_map_points():
    """Draw current control points on the map, removing previous overlays."""
    global ctrl_artists
    for a in ctrl_artists:
        try: a.remove()
        except Exception: pass
    ctrl_artists = []
    lons, lats = [], []
    for r in rows:
        try:
            lo = float(r.get("lon_deg")); la = float(r.get("lat_deg"))
            if not (np.isnan(lo) or np.isnan(la)):
                lons.append(lo); lats.append(la)
        except Exception:
            pass
    if lons:
        sc = ax_map.scatter(lons, lats, s=18, color="tab:blue", alpha=0.85, zorder=5)
        ctrl_artists.append(sc)
        ln, = ax_map.plot(lons, lats, color="tab:blue", alpha=0.35, linewidth=0.9, zorder=5)
        ctrl_artists.append(ln)

def zoom_map_to_points(pad_lon=1.0, pad_lat=0.8):
    lons, lats = [], []
    for r in rows:
        try:
            lo = float(r.get("lon_deg")); la = float(r.get("lat_deg"))
            if not (np.isnan(lo) or np.isnan(la)):
                lons.append(lo); lats.append(la)
        except Exception:
            pass
    if lons:
        ax_map.set_xlim(min(lons)-pad_lon, max(lons)+pad_lon)
        ax_map.set_ylim(min(lats)-pad_lat, max(lats)+pad_lat)

# -----------------------------------------------------------------------------
# Controls layout helpers (for ax_ctrl)
# -----------------------------------------------------------------------------
def _place(ax_parent, x0, y0, w, h):
    bx = ax_parent.get_position()
    return fig.add_axes([bx.x0 + x0*bx.width, bx.y0 + y0*bx.height,
                         max(0.001, w*bx.width), max(0.001, h*bx.height)])

Y, GAP = 0.94, 0.010

def row(h=0.06):
    global Y
    h = min(h, max(0.04, Y - 0.10))
    axb = _place(ax_ctrl, 0.02, Y - h, 0.96, h)
    Y  -= (h + GAP)
    return axb

def btnrow():
    global Y
    h = 0.06; y = Y - h
    axL = _place(ax_ctrl, 0.02, y, 0.46, h)
    axR = _place(ax_ctrl, 0.52, y, 0.46, h)
    Y  -= (h + GAP)
    return axL, axR

# -----------------------------------------------------------------------------
# Widgets
# -----------------------------------------------------------------------------
tb_name = TextBox(row(), "name:   ", initial="")
tb_lon  = TextBox(row(), "lon_deg:", initial="")
tb_lat  = TextBox(row(), "lat_deg:", initial="")
tb_x    = TextBox(row(), "x_px:   ", initial="")
tb_y    = TextBox(row(), "y_px:   ", initial="")
ax_add, ax_upd = btnrow()
ax_del, ax_save = btnrow()
ax_load, ax_exp = btnrow()
btn_add  = Button(ax_add,  "Add")
btn_upd  = Button(ax_upd,  "Update")
btn_del  = Button(ax_del,  "Delete")
btn_save = Button(ax_save, "Save CSV")
btn_load = Button(ax_load, "Load CSV")
btn_exp  = Button(ax_exp,  "Export PNG")

# Warp Graticule panel
tb_lonmin  = TextBox(row(0.06), "lon_min:",  initial="")
tb_lonmax  = TextBox(row(0.06), "lon_max:",  initial="")
tb_latmin  = TextBox(row(0.06), "lat_min:",  initial="")
tb_latmax  = TextBox(row(0.06), "lat_max:",  initial="")
tb_lonstep = TextBox(row(0.06), "lon_step:", initial="1")
tb_latstep = TextBox(row(0.06), "lat_step:", initial="1")
tb_lam     = TextBox(row(0.06), "lam:",      initial="0.01")
ax_warp, ax_auto = btnrow()
btn_warp  = Button(ax_warp, "Warp Graticule")
btn_auto  = Button(ax_auto, "Auto-range from points")

# Map zoom button
ax_zoom = _place(ax_ctrl, 0.30, 0.01, 0.14, 0.035)
btn_zoom = Button(ax_zoom, "Zoom map")
btn_zoom.on_clicked(lambda e: (zoom_map_to_points(), refresh_map_points(), fig.canvas.draw_idle()))

# ---- Scrollable list in its own axes ----
ax_list.set_facecolor("#f4f4f4")
ax_list.set_xticks([]); ax_list.set_yticks([])
for s in ax_list.spines.values():
    s.set_visible(True); s.set_color("0.75")

list_text = ax_list.text(0.02, 0.98, "", va="top",
                         family="monospace", fontsize=9,
                         transform=ax_list.transAxes)

# paging buttons, anchored near the list panel
bx = ax_list.get_position()
ax_prev = fig.add_axes([bx.x0 + 0.02*bx.width, bx.y0 - 0.045*bx.height, 0.10*bx.width, 0.035*bx.height])
ax_next = fig.add_axes([bx.x0 + 0.14*bx.width, bx.y0 - 0.045*bx.height, 0.10*bx.width, 0.035*bx.height])
btn_prev = Button(ax_prev, "▲ Prev")
btn_next = Button(ax_next, "▼ Next")

status = fig.text(0.01, 0.01,
                  "Click image for x,y; click map for lon/lat; Add → Save. Use Warp Graticule to render lines.",
                  fontsize=9)

# -----------------------------------------------------------------------------
# Behavior
# -----------------------------------------------------------------------------
def fmt_line(i, r):
    def f(v,w): 
        return f"{v:.4f}".rjust(w) if isinstance(v,(int,float,np.floating)) and not pd.isna(v) else str(v).rjust(w)
    name = (r.get("name") or "")[:18]
    return f"{i+1:02d}. {name:<18}  x={f(r.get('x_px'),8)}  y={f(r.get('y_px'),8)}  lon={f(r.get('lon_deg'),10)}  lat={f(r.get('lat_deg'),10)}"

def refresh():
    global list_offset
    # image points + labels
    xs, ys = [], []
    for r in rows:
        try:
            x=float(r.get("x_px")); y=float(r.get("y_px"))
            if not (np.isnan(x) or np.isnan(y)):
                xs.append(x); ys.append(y)
        except Exception:
            pass
    scat.set_offsets(np.column_stack([xs,ys]) if xs else np.empty((0,2)))
    for t in list(labels):
        try: t.remove()
        except Exception: pass
    labels.clear()
    for i,(x,y) in enumerate(zip(xs,ys)):
        labels.append(ax_img.text(x+6, y-6, str(i+1), fontsize=9,
                                  color="deepskyblue", weight="bold"))

    # list slice
    max_off = max(0, len(rows) - MAX_LIST_LINES)
    list_offset = max(0, min(list_offset, max_off))
    visible = rows[list_offset:list_offset+MAX_LIST_LINES]
    list_text.set_text("\n".join(fmt_line(i+list_offset, r) for i,r in enumerate(visible)))

    # map points
    refresh_map_points()
    fig.canvas.draw_idle()

def add_row(_=None):
    global pending_xy, selected_idx
    try:
        lon=float(tb_lon.text.strip()); lat=float(tb_lat.text.strip())
    except Exception:
        status.set_text("Enter lon/lat (or click on the map)."); fig.canvas.draw_idle(); return
    x_txt, y_txt = tb_x.text.strip(), tb_y.text.strip()
    if x_txt and y_txt:
        try: x=float(x_txt); y=float(y_txt)
        except Exception:
            status.set_text("x_px/y_px must be numbers."); fig.canvas.draw_idle(); return
    elif pending_xy is not None:
        x, y = pending_xy
    else:
        status.set_text("Click image to capture x,y (or type)."); fig.canvas.draw_idle(); return
    name = tb_name.text.strip() or f"P{len(rows)+1}"
    rows.append({"name":name,"x_px":x,"y_px":y,"lon_deg":lon,"lat_deg":lat})
    tb_name.set_val(""); tb_x.set_val(""); tb_y.set_val("")
    pending_xy = None; refresh()

def update_row(_=None):
    if selected_idx is None or not (0 <= selected_idx < len(rows)):
        status.set_text("Select a row (click in list) before Update."); fig.canvas.draw_idle(); return
    r = rows[selected_idx]
    for tb, key in [(tb_lon,"lon_deg"),(tb_lat,"lat_deg"),(tb_x,"x_px"),(tb_y,"y_px")]:
        txt = tb.text.strip()
        if txt:
            try: r[key] = float(txt)
            except Exception: pass
    name = tb_name.text.strip()
    if name: r["name"] = name
    refresh()

def delete_row(_=None):
    global selected_idx
    if selected_idx is not None and 0 <= selected_idx < len(rows):
        del rows[selected_idx]; selected_idx = None; refresh()
    else:
        status.set_text("Select a row to Delete."); fig.canvas.draw_idle()

def save_rows(_=None):
    save_csv(args.csv); status.set_text(f"Saved {len(rows)} rows → {args.csv}"); fig.canvas.draw_idle()

def load_rows(_=None):
    load_csv(args.csv); zoom_map_to_points()
    status.set_text(f"Loaded {len(rows)} rows from {args.csv}"); refresh()

def export_png(_=None):
    out = os.path.splitext(args.image)[0] + "_control_points_overlay.png"
    fig2, ax2 = plt.subplots(figsize=(10,6))
    ax2.imshow(img); ax2.set_xlim(0,W); ax2.set_ylim(H,0); ax2.set_xticks([]); ax2.set_yticks([])
    xs=[r["x_px"] for r in rows if pd.notna(r.get("x_px"))]
    ys=[r["y_px"] for r in rows if pd.notna(r.get("y_px"))]
    ax2.scatter(xs,ys,s=30,color="deepskyblue")
    for i,(x,y) in enumerate(zip(xs,ys)):
        ax2.text(x+6,y-6,str(i+1),fontsize=9,color="deepskyblue",weight="bold")
    ax2.set_title("Control points (numbers = row indices)")
    plt.tight_layout(); plt.savefig(out,dpi=160); plt.close(fig2)
    status.set_text(f"Exported overlay → {out}"); fig.canvas.draw_idle()

def on_click_img(event):
    global pending_xy, selected_idx
    if event.inaxes != ax_img or event.button != 1: return
    if event.xdata is None or event.ydata is None: return
    pending_xy = (round(float(event.xdata),2), round(float(event.ydata),2))
    tb_x.set_val(str(pending_xy[0])); tb_y.set_val(str(pending_xy[1]))
    selected_idx = None
    status.set_text(f"Photo: x={pending_xy[0]}, y={pending_xy[1]} captured."); fig.canvas.draw_idle()

def on_click_map(event):
    if event.inaxes != ax_map or event.button != 1: return
    if event.xdata is None or event.ydata is None: return
    lon = float(np.clip(event.xdata, -180, 180))
    lat = float(np.clip(event.ydata,  -90,  90))
    tb_lon.set_val(f"{lon:.6f}"); tb_lat.set_val(f"{lat:.6f}")
    status.set_text(f"Map: lon={lon:.6f}, lat={lat:.6f} captured."); fig.canvas.draw_idle()

def on_click_list(event):
    global selected_idx
    if event.inaxes != ax_list or not rows: return
    bbox = ax_list.get_window_extent(renderer=fig.canvas.get_renderer())
    line_h_px = bbox.height / (MAX_LIST_LINES + 0.2)
    idx_local = int((bbox.y1 - event.y) / line_h_px)
    if 0 <= idx_local < MAX_LIST_LINES:
        idx = list_offset + idx_local
        if 0 <= idx < len(rows):
            selected_idx = idx
            r = rows[idx]
            tb_name.set_val(str(r.get("name","")))
            tb_lon.set_val("" if pd.isna(r.get("lon_deg")) else str(r.get("lon_deg")))
            tb_lat.set_val("" if pd.isna(r.get("lat_deg")) else str(r.get("lat_deg")))
            tb_x.set_val("" if pd.isna(r.get("x_px")) else str(r.get("x_px")))
            tb_y.set_val("" if pd.isna(r.get("y_px")) else str(r.get("y_px")))
            refresh()

def autorange_from_points(_=None):
    df = pd.DataFrame(rows)
    if df.empty or df["lon_deg"].isna().all() or df["lat_deg"].isna().all():
        status.set_text("No lon/lat yet — add points first."); fig.canvas.draw_idle(); return
    lon_min = df["lon_deg"].min() - 1.0
    lon_max = df["lon_deg"].max() + 1.0
    lat_min = df["lat_deg"].min() - 0.8
    lat_max = df["lat_deg"].max() + 0.8
    tb_lonmin.set_val(f"{lon_min:.2f}")
    tb_lonmax.set_val(f"{lon_max:.2f}")
    tb_latmin.set_val(f"{lat_min:.2f}")
    tb_latmax.set_val(f"{lat_max:.2f}")
    status.set_text("Auto-range filled from current points."); fig.canvas.draw_idle()

def open_file(path):
    try:
        if platform.system() == "Windows":
            os.startfile(path)  # type: ignore
        elif platform.system() == "Darwin":
            subprocess.Popen(["open", path])
        else:
            subprocess.Popen(["xdg-open", path])
    except Exception:
        pass

def run_warp(_=None):
    save_rows()  # ensure CSV is current
    script_path = os.path.join(os.path.dirname(__file__), "warp_graticule_overlay.py")
    if not os.path.exists(script_path):
        status.set_text("warp_graticule_overlay.py not found in this folder.")
        fig.canvas.draw_idle(); return

    def get_float(tb, default=None):
        txt = tb.text.strip()
        if not txt: return default
        try: return float(txt)
        except Exception: return default

    lon_step = get_float(tb_lonstep, 1.0)
    lat_step = get_float(tb_latstep, 1.0)
    lam      = get_float(tb_lam,     0.01)
    lon_min  = get_float(tb_lonmin,  None)
    lon_max  = get_float(tb_lonmax,  None)
    lat_min  = get_float(tb_latmin,  None)
    lat_max  = get_float(tb_latmax,  None)

    cmd = [sys.executable, script_path, "--image", args.image, "--csv", args.csv,
           "--lon-step", str(lon_step), "--lat-step", str(lat_step),
           "--lam", str(lam)]
    if lon_min is not None: cmd += ["--lon-min", str(lon_min)]
    if lon_max is not None: cmd += ["--lon-max", str(lon_max)]
    if lat_min is not None: cmd += ["--lat-min", str(lat_min)]
    if lat_max is not None: cmd += ["--lat-max", str(lat_max)]

    status.set_text("Running warp_graticule_overlay.py…")
    fig.canvas.draw_idle()
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, check=False)
        txt = out.stdout.strip() + ("\n" + out.stderr.strip() if out.stderr else "")
        if txt: print(txt)
        out_png = os.path.splitext(args.image)[0] + "_graticule_overlay.png"
        if os.path.exists(out_png):
            status.set_text(f"Wrote {out_png} — opening."); fig.canvas.draw_idle()
            time.sleep(0.3); open_file(out_png)
        else:
            status.set_text("Warp done. (Output not found — check terminal.)"); fig.canvas.draw_idle()
    except Exception as e:
        status.set_text(f"Warp failed: {e}"); fig.canvas.draw_idle()

# Bind buttons
btn_add.on_clicked(add_row);   btn_upd.on_clicked(update_row)
btn_del.on_clicked(delete_row);btn_save.on_clicked(save_rows)
btn_load.on_clicked(load_rows);btn_exp.on_clicked(export_png)
btn_warp.on_clicked(run_warp); btn_auto.on_clicked(autorange_from_points)

def _page(delta):
    global list_offset
    list_offset = max(0, min(list_offset + delta, max(0, len(rows)-MAX_LIST_LINES)))
    refresh()

btn_prev.on_clicked(lambda e: _page(-MAX_LIST_LINES))  # page up
btn_next.on_clicked(lambda e: _page(+MAX_LIST_LINES))  # page down

def on_scroll(event):
    if event.inaxes == ax_list and len(rows) > MAX_LIST_LINES:
        _page(-1 if event.button == 'up' else +1)

fig.canvas.mpl_connect("scroll_event", on_scroll)

# Mouse clicks
def on_any_click(event):
    if event.inaxes == ax_img and event.button == 1 and event.xdata is not None:
        on_click_img(event)
    elif event.inaxes == ax_map and event.button == 1 and event.xdata is not None:
        on_click_map(event)
    elif event.inaxes == ax_list and event.button == 1:
        on_click_list(event)

fig.canvas.mpl_connect("button_press_event", on_any_click)

# Boot
load_rows()
refresh()
plt.show()
