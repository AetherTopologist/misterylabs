# st_control_points_picker.py
# Streamlit Control Points Picker — ISS image edition (clean, single-layout version)

import os, sys, json, subprocess, tempfile
from dataclasses import dataclass, asdict
from typing import List, Optional, Tuple

import numpy as np
import pandas as pd
from PIL import Image

import streamlit as st
from streamlit_image_coordinates import streamlit_image_coordinates
from streamlit_folium import st_folium
import folium
import matplotlib.pyplot as plt

from st_aggrid import AgGrid, GridOptionsBuilder, GridUpdateMode



# ----------------- Data model -----------------
@dataclass
class Pt:
    name: str
    x_px: float
    y_px: float
    lon_deg: float
    lat_deg: float

CSV_COLS = ["name", "x_px", "y_px", "lon_deg", "lat_deg"]

# ----------------- Session init -----------------
def _init_state():
    ss = st.session_state
    ss.setdefault("rows", [])                       # List[Pt]
    ss.setdefault("selected_idx", None)             # int | None
    ss.setdefault("image_path", "")
    ss.setdefault("csv_path", "control_points.csv")
    ss.setdefault("lon_step", 1.0)
    ss.setdefault("lat_step", 1.0)
    ss.setdefault("lam", 0.02)
    ss.setdefault("lon_min", None)
    ss.setdefault("lon_max", None)
    ss.setdefault("lat_min", None)
    ss.setdefault("lat_max", None)
    ss.setdefault("status", "Ready.")
    ss.setdefault("img_w", None)
    ss.setdefault("img_h", None)
    # capture buffers
    ss.setdefault("last_xy", None)                 # (x,y)
    ss.setdefault("last_lonlat", None)             # (lon,lat)
    # editor fields (so we can programmatically update)

    ss.setdefault("auto_fill", True)
    ss.setdefault("_applied_xy", None)       # guard to avoid rerun loops
    ss.setdefault("_applied_lonlat", None)
    # Initial values for editor widgets (only used the very first render)
    ss.setdefault("ed_name", "")
    ss.setdefault("ed_x", 0.0)
    ss.setdefault("ed_y", 0.0)
    ss.setdefault("ed_lon", 0.0)
    ss.setdefault("ed_lat", 0.0)

    # NEW: pending values that will be applied before widgets are created
    ss.setdefault("_ed_x_pending", None)
    ss.setdefault("_ed_y_pending", None)
    ss.setdefault("_ed_lon_pending", None)
    ss.setdefault("_ed_lat_pending", None)
    ss.setdefault("_ed_name_pending", None)   # NEW

# ----------------- I/O helpers -----------------
def load_image_dims(path: str):
    try:
        with Image.open(path) as im:
            return im.size  # (W,H)
    except Exception:
        return None, None

def save_csv(path: str, rows: List[Pt]):
    df = pd.DataFrame([asdict(p) for p in rows], columns=CSV_COLS)
    df.to_csv(path, index=False)

def load_csv(path: str) -> List[Pt]:
    df = pd.read_csv(path)
    for c in ["x_px", "y_px", "lon_deg", "lat_deg"]:
        if c in df.columns:
            df[c] = pd.to_numeric(df[c], errors="coerce")
    out: List[Pt] = []
    for _, r in df.iterrows():
        out.append(Pt(
            name=str(r.get("name", "")),
            x_px=float(r.get("x_px", np.nan)),
            y_px=float(r.get("y_px", np.nan)),
            lon_deg=float(r.get("lon_deg", np.nan)),
            lat_deg=float(r.get("lat_deg", np.nan)),
        ))
    return out

def export_points_overlay(image_path: str, rows: List[Pt]) -> Optional[str]:
    if not os.path.exists(image_path):
        return None
    base, _ = os.path.splitext(image_path)
    out = base + "_control_points_overlay.png"

    fig, ax = plt.subplots(figsize=(10, 6))
    im = Image.open(image_path).convert("RGB")
    W, H = im.size
    ax.imshow(im)
    ax.set_xlim(0, W); ax.set_ylim(H, 0)
    ax.set_xticks([]); ax.set_yticks([])
    xs = [r.x_px for r in rows if np.isfinite(r.x_px)]
    ys = [r.y_px for r in rows if np.isfinite(r.y_px)]
    ax.scatter(xs, ys, s=30)
    for i, (x, y) in enumerate(zip(xs, ys), start=1):
        ax.text(x + 6, y - 6, str(i), fontsize=9, weight="bold")
    fig.tight_layout()
    fig.savefig(out, dpi=160)
    plt.close(fig)
    return out

def run_warp(image_path: str, csv_path: str, lon_step: float, lat_step: float, lam: float,
             lon_min, lon_max, lat_min, lat_max) -> str:
    base_dir = os.path.dirname(__file__)
    script_path = os.path.join(base_dir, "warp_graticule_overlay.py")
    out_png = os.path.splitext(image_path)[0] + "_graticule_overlay.png"

    if not os.path.exists(script_path):
        st.session_state.status = "warp_graticule_overlay.py not found next to this file."
        return out_png

    cmd = [
        sys.executable, script_path,
        "--image", image_path, "--csv", csv_path,
        "--lon-step", str(lon_step),
        "--lat-step", str(lat_step),
        "--lam", str(lam),
    ]
    if lon_min is not None: cmd += ["--lon-min", str(lon_min)]
    if lon_max is not None: cmd += ["--lon-max", str(lon_max)]
    if lat_min is not None: cmd += ["--lat-min", str(lat_min)]
    if lat_max is not None: cmd += ["--lat-max", str(lat_max)]

    env = os.environ.copy()
    env["MPLBACKEND"] = "Agg"
    env.setdefault("QT_QPA_PLATFORM", "offscreen")

    try:
        out = subprocess.run(cmd, capture_output=True, text=True, check=False, env=env)
        logs = (out.stdout or "") + ("\n" + out.stderr if out.stderr else "")
        if logs.strip():
            with st.expander("Warp logs"):
                st.code(logs)
        if os.path.exists(out_png):
            st.session_state.status = f"Warp complete → {os.path.basename(out_png)}"
        else:
            st.session_state.status = "Warp ran; output not found (check logs)."
    except Exception as e:
        st.session_state.status = f"Warp failed: {e}"
    return out_png

# ----------------- Row ops -----------------
def add_point_from_editor():
    s = st.session_state
    st.session_state.rows.append(Pt(
        s.ed_name or f"P{len(s.rows)+1}",
        float(s.ed_x), float(s.ed_y), float(s.ed_lon), float(s.ed_lat)
    ))

def update_point(idx: Optional[int]):
    s = st.session_state
    if idx is None or not (0 <= idx < len(s.rows)): return
    r = s.rows[idx]
    r.name    = s.ed_name or r.name
    r.x_px    = float(s.ed_x)
    r.y_px    = float(s.ed_y)
    r.lon_deg = float(s.ed_lon)
    r.lat_deg = float(s.ed_lat)

def delete_point(idx: Optional[int]):
    ss = st.session_state
    if idx is None: return
    if 0 <= idx < len(ss.rows):
        del ss.rows[idx]
        ss.selected_idx = None

def autorange_from_points(rows: List[Pt]):
    df = pd.DataFrame([asdict(p) for p in rows]) if rows else None
    if df is None or df.empty or df["lon_deg"].isna().all() or df["lat_deg"].isna().all():
        st.session_state.status = "No lon/lat yet — add points first."
        return
    st.session_state.lon_min = float(df["lon_deg"].min() - 1.0)
    st.session_state.lon_max = float(df["lon_deg"].max() + 1.0)
    st.session_state.lat_min = float(df["lat_deg"].min() - 0.8)
    st.session_state.lat_max = float(df["lat_deg"].max() + 0.8)
    st.session_state.status = "Auto-range filled from current points."

def _apply_pending_editor_values():
    ss = st.session_state
    for k in ("ed_name", "ed_x", "ed_y", "ed_lon", "ed_lat"):
        pend = f"_{k}_pending"
        if ss.get(pend) is not None:
            st.session_state[k] = ss[pend]   # safe because widgets not created yet
            ss[pend] = None

# ----------------- UI panes -----------------
def render_editor():
    ss = st.session_state
    st.subheader("Point editor")

    # ---------- Points table (render FIRST so selection can populate inputs) ----------
    st.markdown("### Points ↔")
    if ss.rows:
        df = pd.DataFrame([asdict(p) for p in ss.rows], columns=CSV_COLS)

        # Add a stable row id so we can map selection to underlying list
        df = df.copy()
        df.insert(0, "row", range(len(df)))  # 0-based row id

        # Build grid
        gob = GridOptionsBuilder.from_dataframe(df)
        gob.configure_default_column(resizable=True, filter=True, sortable=True)
        gob.configure_selection(selection_mode="single", use_checkbox=False, suppressRowDeselection=False)
        gob.configure_grid_options(rowSelection="single", suppressCellSelection=True, animateRows=True)

        grid = AgGrid(
            df,
            gridOptions=gob.build(),
            key="points_grid",
            height=320,
            theme="streamlit",
            update_mode=GridUpdateMode.SELECTION_CHANGED,   # <— optional cleanup
            allow_unsafe_jscode=True,
            fit_columns_on_grid_load=True,
            reload_data=False,
            enable_enterprise_modules=False,
        )

        # Handle selection -> set selected_idx and write PENDING editor values, then rerun
        sel_rows = grid.get("selected_rows", [])

        # st_aggrid can return a DataFrame here on some versions
        if isinstance(sel_rows, pd.DataFrame):
            sel_rows = sel_rows.to_dict("records")

        if isinstance(sel_rows, list) and len(sel_rows) > 0:
            sel = sel_rows[0]
            # "row" came from our inserted stable id column
            ridx = int(sel.get("row", -1))
            if 0 <= ridx < len(ss.rows):
                ss.selected_idx = ridx
                r = ss.rows[ridx]
                ss["_ed_name_pending"] = r.name
                ss["_ed_x_pending"]    = float(r.x_px)
                ss["_ed_y_pending"]    = float(r.y_px)
                ss["_ed_lon_pending"]  = float(r.lon_deg)
                ss["_ed_lat_pending"]  = float(r.lat_deg)
                st.rerun()

        if ss.selected_idx is not None and 0 <= ss.selected_idx < len(ss.rows):
            r = ss.rows[ss.selected_idx]
            st.caption(f"Selected → {ss.selected_idx}: {r}")
        else:
            st.caption("Select a row to load it into the editor.")
    else:
        st.caption("No points yet. Add some!")

    # ---------- Editor inputs (render AFTER the table) ----------
    c0 = st.columns(1)[0]
    st.text_input("name", key="ed_name")
    c1, c2 = st.columns(2)
    with c1:
        st.number_input("x_px", step=0.1, key="ed_x")
        st.number_input("lon (°)", step=0.000001, format="%.6f", key="ed_lon")
    with c2:
        st.number_input("y_px", step=0.1, key="ed_y")
        st.number_input("lat (°)", step=0.000001, format="%.6f", key="ed_lat")

    # Capture apply row (only shown if auto-fill is OFF)
    if not st.session_state.auto_fill:
        ca1, ca2, ca3 = st.columns(3)
        if ca1.button("Use captured x,y", use_container_width=True):
            if st.session_state.last_xy:
                x, y = st.session_state.last_xy
                st.session_state["ed_x"] = round(x, 2)
                st.session_state["ed_y"] = round(y, 2)
                st.session_state._applied_xy = (x, y)
                st.rerun()
        if ca2.button("Use captured lon,lat", use_container_width=True):
            if st.session_state.last_lonlat:
                lon, lat = st.session_state.last_lonlat
                st.session_state["ed_lon"] = round(lon, 6)
                st.session_state["ed_lat"] = round(lat, 6)
                st.session_state._applied_lonlat = (lon, lat)
                st.rerun()
        if ca3.button("Quick-Add from captures", use_container_width=True):
            x, y = st.session_state.get("last_xy", (st.session_state["ed_x"], st.session_state["ed_y"]))
            lon, lat = st.session_state.get("last_lonlat", (st.session_state["ed_lon"], st.session_state["ed_lat"]))
            st.session_state.rows.append(Pt(st.session_state["ed_name"] or f"P{len(st.session_state.rows)+1}",
                                            float(x), float(y), float(lon), float(lat)))
            st.session_state.status = "Quick-added point."
            st.rerun()

    # Action buttons
    b1, b2, b3 = st.columns(3)
    if b1.button("Add", use_container_width=True):
        add_point_from_editor()
        ss.status = "Added point."
        st.rerun()
    if b2.button("Update", use_container_width=True):
        update_point(ss.selected_idx)
        ss.status = "Updated point."
        st.rerun()
    if b3.button("Delete", use_container_width=True):
        delete_point(ss.selected_idx)
        ss.status = "Deleted (if a row was selected)."
        st.rerun()

    # CSV download (optional, after the editor)
    if ss.rows:
        df_dl = pd.DataFrame([asdict(p) for p in ss.rows], columns=CSV_COLS)
        st.download_button(
            "Download CSV",
            df_dl.to_csv(index=False).encode("utf-8"),
            file_name=os.path.basename(ss.csv_path) or "control_points.csv",
            mime="text/csv",
            use_container_width=True
        )

def render_photo(img_width: int, key_suffix: str = ""):
    s = st.session_state
    st.subheader("Photo (click to capture x,y)")
    if s.image_path and os.path.exists(s.image_path):
        res = streamlit_image_coordinates(s.image_path, key=f"photo_click_{key_suffix}", width=int(img_width))
        if res and "x" in res and "y" in res:
            xy = (float(res["x"]), float(res["y"]))
            s.last_xy = xy
            st.success(f"Captured x={xy[0]:.2f}, y={xy[1]:.2f}")
            # apply only if new
            if s.auto_fill and s._applied_xy != xy:
                s["_ed_x_pending"] = round(xy[0], 2)
                s["_ed_y_pending"] = round(xy[1], 2)
                s._applied_xy = xy
                st.rerun()
    else:
        st.warning("Set a valid image in the sidebar.")

    st.markdown("---")
    if s.image_path:
        over_png = os.path.splitext(s.image_path)[0] + "_control_points_overlay.png"
        if os.path.exists(over_png):
            st.markdown("**Control-points overlay preview**")
            st.image(over_png, use_container_width=True)
        warp_png = os.path.splitext(s.image_path)[0] + "_graticule_overlay.png"
        if os.path.exists(warp_png):
            st.markdown("**Graticule warp preview**")
            st.image(warp_png, use_container_width=True)

def _points_bounds(rows: List[Pt]) -> Optional[Tuple[float,float,float,float]]:
    lons = [r.lon_deg for r in rows if np.isfinite(r.lon_deg)]
    lats = [r.lat_deg for r in rows if np.isfinite(r.lat_deg)]
    if not lons or not lats: return None
    return (min(lats), min(lons), max(lats), max(lons))  # lat_min, lon_min, lat_max, lon_max

def render_map(map_height: int):
    s = st.session_state
    st.subheader("Reference map (click to capture lon/lat)")

    bounds = _points_bounds(s.rows)
    m = folium.Map(location=[20.0, 0.0], zoom_start=3, tiles="OpenStreetMap")

    for i, r in enumerate(s.rows, start=1):
        if np.isfinite(r.lon_deg) and np.isfinite(r.lat_deg):
            folium.CircleMarker(
                location=[r.lat_deg, r.lon_deg],
                radius=3, weight=2, fill=True, fill_opacity=0.8,
                tooltip=f"{i}. {r.name} ({r.lon_deg:.4f}, {r.lat_deg:.4f})"
            ).add_to(m)

    if bounds:
        lat_min, lon_min, lat_max, lon_max = bounds
        m.fit_bounds([[lat_min, lon_min], [lat_max, lon_max]])
    elif all(v is not None for v in [s.lat_min, s.lat_max, s.lon_min, s.lon_max]):
        m.fit_bounds([[float(s.lat_min), float(s.lon_min)], [float(s.lat_max), float(s.lon_max)]])

    out = st_folium(m, height=int(map_height), width=None, returned_objects=["last_clicked"])
    if out and out.get("last_clicked"):
        lon = float(out["last_clicked"]["lng"])
        lat = float(out["last_clicked"]["lat"])
        ll = (lon, lat)
        s.last_lonlat = ll
        st.success(f"Captured lon={lon:.6f}, lat={lat:.6f}")
        # apply only if new
        if s.auto_fill and s._applied_lonlat != ll:
            s["_ed_lon_pending"] = round(lon, 6)
            s["_ed_lat_pending"] = round(lat, 6)
            s._applied_lonlat = ll
            st.rerun()

# ----------------- App -----------------
def main():
    st.set_page_config(page_title="Control Points Picker (Streamlit)", layout="wide")
    _init_state()
    _apply_pending_editor_values()
    ss = st.session_state

    st.title("Control Points Picker — Streamlit edition")

    # ---- Sidebar: I/O + params + layout ----
    with st.sidebar:
        st.header("I/O")
        up = st.file_uploader("Photo (JPG/PNG)", type=["jpg", "jpeg", "png"], key="uploader_key")
        if up is not None:
            tmpdir = tempfile.gettempdir()
            tmp_path = os.path.join(tmpdir, f"_uploaded_{up.name}")
            with open(tmp_path, "wb") as f:
                f.write(up.getbuffer())
            ss.image_path = tmp_path
        else:
            ss.image_path = st.text_input("Image path", value=ss.image_path)

        if ss.image_path and os.path.exists(ss.image_path):
            W, H = load_image_dims(ss.image_path)
            ss.img_w, ss.img_h = W, H
            st.caption(f"Image size: {W} × {H}px")

        ss.csv_path = st.text_input("CSV path", value=ss.csv_path)

        st.divider()
        st.header("Warp params")
        ss.lon_step = st.number_input("lon_step (°)", value=float(ss.lon_step), step=0.1)
        ss.lat_step = st.number_input("lat_step (°)", value=float(ss.lat_step), step=0.1)
        ss.lam      = st.number_input("lam (smoothing)", value=float(ss.lam), step=0.01, format="%.3f")

        c1, c2 = st.columns(2)
        with c1:
            ss.lon_min = st.number_input("lon_min (opt)", value=float(ss.lon_min) if ss.lon_min is not None else 0.0, step=0.5, format="%.3f")
            ss.lat_min = st.number_input("lat_min (opt)", value=float(ss.lat_min) if ss.lat_min is not None else 0.0, step=0.5, format="%.3f")
        with c2:
            ss.lon_max = st.number_input("lon_max (opt)", value=float(ss.lon_max) if ss.lon_max is not None else 0.0, step=0.5, format="%.3f")
            ss.lat_max = st.number_input("lat_max (opt)", value=float(ss.lat_max) if ss.lat_max is not None else 0.0, step=0.5, format="%.3f")

        if st.button("Auto-range from points"):
            autorange_from_points(ss.rows)

        st.divider()
        b1, b2 = st.columns(2)
        with b1:
            if st.button("Load CSV"):
                if os.path.exists(ss.csv_path):
                    ss.rows = load_csv(ss.csv_path)
                    ss.status = f"Loaded {len(ss.rows)} rows."
                else:
                    ss.status = "CSV not found."
        with b2:
            if st.button("Save CSV"):
                try:
                    save_csv(ss.csv_path, ss.rows)
                    ss.status = f"Saved {len(ss.rows)} rows → {ss.csv_path}"
                except Exception as e:
                    ss.status = f"Save failed: {e}"

        if st.button("Export control-points overlay PNG"):
            if ss.image_path:
                out = export_points_overlay(ss.image_path, ss.rows)
                if out and os.path.exists(out):
                    ss.status = f"Exported → {os.path.basename(out)}"
                else:
                    ss.status = "Export failed."
            else:
                ss.status = "No image selected."

        st.divider()
        if st.button("Warp graticule (run script)"):
            if ss.image_path and os.path.exists(ss.csv_path):
                _ = run_warp(
                    ss.image_path, ss.csv_path, ss.lon_step, ss.lat_step, ss.lam,
                    ss.lon_min, ss.lon_max, ss.lat_min, ss.lat_max
                )
            else:
                ss.status = "Need image + CSV (save first)."

        st.info(ss.status)

        st.header("Layout")
        layout_mode = st.radio(
            "Main panel layout",
            ["Side-by-side", "Stacked: Photo → Map", "Stacked: Map → Photo"],
            index=0,
            key="layout_mode_key"
        )
        editor_frac     = st.slider("Editor column width (fraction)", 0.25, 0.65, 0.38, 0.01, key="editor_frac_key")
        img_display_px  = st.slider("Photo width (px)", 600, 1600, 1100, 10, key="img_w_key")
        map_height_px   = st.slider("Map height (px)", 360, 900, 520, 10, key="map_h_key")

        # ... your layout controls ...
        st.session_state.auto_fill = st.checkbox("Auto-fill editor from clicks", value=st.session_state.get("auto_fill", True))

        ss = st.session_state


    # ---- Main layout (single source of truth) ----
    vis_frac = 1.0 - float(editor_frac)
    left, right = st.columns([editor_frac, vis_frac])

    _apply_pending_editor_values()
    with left:
        render_editor()

    with right:
        if layout_mode == "Side-by-side":
            pcol, mcol = st.columns([1.0, 1.0])
            with pcol:
                render_photo(img_width=img_display_px, key_suffix="side")
            with mcol:
                render_map(map_height=int(map_height_px))
        else:
            order = ["photo", "map"] if layout_mode.startswith("Stacked: Photo") else ["map", "photo"]
            for pane in order:
                if pane == "photo":
                    render_photo(img_width=img_display_px, key_suffix="stack")
                else:
                    render_map(map_height=int(map_height_px))
                st.markdown("---")

    st.caption(ss.status)

if __name__ == "__main__":
    main()
