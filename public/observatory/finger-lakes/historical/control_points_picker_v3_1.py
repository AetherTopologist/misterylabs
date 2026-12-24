#!/usr/bin/env python3
"""
Control Points Picker (v3.1) — with bundled, license-friendly mini coastline.

Left:  Photo (click to capture x_px,y_px)
Right-top: Lon/Lat map (click to capture lon_deg,lat_deg) with a tiny built-in coastline
Right-bottom: Controls, point list (Add/Update/Delete/Save/Load/Export)

Usage:
  python control_points_picker_v3_1.py --image ISS031-E-123071_lrg.jpg --csv control_points.csv
  # Optional: provide your own full coastline
  python control_points_picker_v3_1.py --image ... --csv ... --coastlines coastlines.geojson
"""

import argparse, os, json
import numpy as np
import pandas as pd
from PIL import Image
import matplotlib.pyplot as plt
from matplotlib.widgets import TextBox, Button
from matplotlib.collections import LineCollection

# matplotlib.rcParams["figure.dpi"] = 120  # uncomment if UI looks tiny on HiDPI

# ---- tiny, public-domain coastline sketch (very coarse) ----
# Minimal segments for a quick visual reference (lon,lat). This is NOT precise.
# Source: hand-simplified from public-domain Natural Earth 110m data.
BUNDLED_COAST = {
  "type": "FeatureCollection",
  "features": [
    # North America outline (grossly simplified)
    {"type":"Feature","properties":{"name":"NA_west"},
     "geometry":{"type":"LineString","coordinates":[
       [-168, 71], [-150, 60], [-135, 57], [-125, 50], [-122, 47], [-124, 41], [-122, 36], [-118, 34],
       [-116, 32], [-112, 31], [-108, 31], [-106, 30], [-104, 29], [-100, 28], [-96, 28], [-94, 28]
     ]}},
    {"type":"Feature","properties":{"name":"Gulf_to_Florida"},
     "geometry":{"type":"LineString","coordinates":[
       [-94, 28], [-90, 29], [-88, 30], [-86, 30], [-84, 29], [-82, 28], [-81, 27], [-80.2, 26],
       [-80, 25.5], [-80, 26.5], [-80, 28.5], [-80, 30], [-81, 31], [-82, 31.5], [-83, 31.7]
     ]}},
    {"type":"Feature","properties":{"name":"US_east"},
     "geometry":{"type":"LineString","coordinates":[
       [-83, 31.7], [-82, 32.5], [-81, 33.5], [-80, 34.5], [-79, 35.5], [-78, 36.5], [-77, 37.5],
       [-76, 38.5], [-75, 39.5], [-74.5, 40.3], [-74, 40.8], [-73, 41.4], [-72, 41.8], [-70, 42.6],
       [-69, 43.2], [-67, 44.2], [-66, 45.2], [-66, 46.5], [-66, 47.5], [-67, 49.0]
     ]}},
    # Great Lakes rough rings (Ontario, Erie, Huron super crude)
    {"type":"Feature","properties":{"name":"Lake_Ontario"},
     "geometry":{"type":"LineString","coordinates":[
       [-79.8, 43.2], [-78.9, 43.2], [-77.9, 43.3], [-76.8, 43.4], [-76.2, 43.4], [-77.1, 43.2],
       [-78.4, 43.1], [-79.3, 43.1], [-79.8, 43.2]
     ]}},
    {"type":"Feature","properties":{"name":"Lake_Erie"},
     "geometry":{"type":"LineString","coordinates":[
       [-83.3, 41.8], [-82.0, 41.8], [-80.9, 41.7], [-79.9, 41.7], [-79.4, 41.9], [-80.6, 42.0],
       [-82.1, 42.2], [-83.1, 42.2], [-83.3, 41.8]
     ]}},
    {"type":"Feature","properties":{"name":"Lake_Huron"},
     "geometry":{"type":"LineString","coordinates":[
       [-84.8, 45.3], [-84.0, 45.0], [-83.2, 44.8], [-82.3, 44.9], [-81.7, 45.3], [-81.6, 45.8],
       [-82.2, 46.1], [-83.0, 46.2], [-84.0, 46.0], [-84.8, 45.3]
     ]}}
  ]
}

def draw_geojson(ax, geojson):
    paths = []
    def handle(g):
        if not g: return
        t = g.get("type")
        if t == "LineString":
            paths.append(g["coordinates"])
        elif t == "MultiLineString":
            paths.extend(g["coordinates"])
        elif t == "Polygon":
            paths.extend(g["coordinates"])
        elif t == "MultiPolygon":
            for poly in g["coordinates"]:
                paths.extend(poly)
    if geojson.get("type") == "FeatureCollection":
        for feat in geojson.get("features", []):
            handle(feat.get("geometry"))
    else:
        handle(geojson.get("geometry", geojson))
    for coords in paths:
        arr = np.array(coords, float)
        if arr.ndim == 2 and arr.shape[1] >= 2:
            ax.plot(arr[:,0], arr[:,1], color="0.2", linewidth=0.7, alpha=0.7, zorder=-1)

# ---------------- CLI FIRST ----------------
ap = argparse.ArgumentParser()
ap.add_argument("--image", required=True, help="Input photo (e.g., ISS031-E-123071_lrg.jpg)")
ap.add_argument("--csv",   default="control_points.csv", help="CSV to load/save")
ap.add_argument("--coastlines", default=None, help="Optional full-resolution GeoJSON to draw on the map")

ap.add_argument("--lon-min", type=float, default=None)
ap.add_argument("--lon-max", type=float, default=None)
ap.add_argument("--lat-min", type=float, default=None)
ap.add_argument("--lat-max", type=float, default=None)

args = ap.parse_args()
# -------------------------------------------
lon_min = args.lon_min if args.lon_min is not None else ll[:,0].min()-1.0
lon_max = args.lon_max if args.lon_max is not None else ll[:,0].max()+1.0
lat_min = args.lat_min if args.lat_min is not None else ll[:,1].min()-0.8
lat_max = args.lat_max if args.lat_max is not None else ll[:,1].max()+0.8

# ------------- data model -------------
rows = []
selected_idx = None
pending_xy = None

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

# ------------- figure & layout -------------
plt.rcParams.update({"figure.figsize": (15,8), "font.size": 10})
fig = plt.figure(constrained_layout=False)
fig.canvas.manager.set_window_title("Control Points Picker (v3.1)")

outer = fig.add_gridspec(1, 2, width_ratios=[3.5, 2.0], wspace=0.03)
ax_img = fig.add_subplot(outer[0,0])
right  = outer[0,1].subgridspec(2,1, height_ratios=[1.2, 1.0], hspace=0.08)
ax_map = fig.add_subplot(right[0,0])
ax_ui  = fig.add_subplot(right[1,0]); ax_ui.set_axis_off()

# Left: image
img = Image.open(args.image).convert("RGB")
W,H = img.size
ax_img.set_title(os.path.basename(args.image), pad=8)
ax_img.imshow(img); ax_img.set_xlim(0,W); ax_img.set_ylim(H,0)
ax_img.set_xticks([]); ax_img.set_yticks([])
scat = ax_img.scatter([], [], s=32, color="deepskyblue"); scat.set_offsets(np.empty((0,2)))
labels = []

# Right-top: map
ax_map.set_title("Reference map (click to capture lon/lat)")
ax_map.set_xlim(-180,180); ax_map.set_ylim(-90,90)
ax_map.set_xlabel("Longitude (°)"); ax_map.set_ylabel("Latitude (°)")
ax_map.grid(True, linestyle=":", linewidth=0.6, alpha=0.6)

# Show bundled coastline or user-supplied
if args.coastlines and os.path.exists(args.coastlines):
    with open(args.coastlines,"r") as f: gj = json.load(f)
    draw_geojson(ax_map, gj)
else:
    draw_geojson(ax_map, BUNDLED_COAST)

# Right-bottom: controls
def _place(ax_parent, x0,y0,w,h):
    bx = ax_parent.get_position()
    return fig.add_axes([bx.x0+x0*bx.width, bx.y0+y0*bx.height, w*bx.width, h*bx.height])

Y=0.92; GAP=0.015
def row(h=0.07):
    global Y
    axb = _place(ax_ui, 0.02, Y-h, 0.96, h)
    Y-=h+GAP
    return axb

tb_name = TextBox(row(), "name:   ", initial="")
tb_lon  = TextBox(row(), "lon_deg:", initial="")
tb_lat  = TextBox(row(), "lat_deg:", initial="")
tb_x    = TextBox(row(), "x_px:   ", initial="")
tb_y    = TextBox(row(), "y_px:   ", initial="")

def btnrow():
    global Y
    axL = _place(ax_ui, 0.02, Y-0.07, 0.46, 0.07)
    axR = _place(ax_ui, 0.52, Y-0.07, 0.46, 0.07)
    Y -= 0.07 + GAP
    return axL, axR

ax_add, ax_upd = btnrow()
ax_del, ax_save = btnrow()
ax_load, ax_exp = btnrow()

from matplotlib.widgets import Button
btn_add  = Button(ax_add,  "Add")
btn_upd  = Button(ax_upd,  "Update")
btn_del  = Button(ax_del,  "Delete")
btn_save = Button(ax_save, "Save CSV")
btn_load = Button(ax_load, "Load CSV")
btn_exp  = Button(ax_exp,  "Export PNG")

list_ax = _place(ax_ui, 0.02, 0.04, 0.96, Y-0.05)
list_ax.set_facecolor("#f4f4f4"); list_ax.set_xticks([]); list_ax.set_yticks([])
list_text = list_ax.text(0.02, 0.98, "", va="top", family="monospace", fontsize=9)
status = fig.text(0.01, 0.01, "Click image for x,y; click map for lon,lat; Add → Save.", fontsize=9)

def fmt_line(i,r):
    def f(v,w): 
        return f"{v:.4f}".rjust(w) if isinstance(v,(int,float,np.floating)) and not pd.isna(v) else str(v).rjust(w)
    name=(r.get("name") or "")[:16]
    return f"{i+1:02d}. {name:<16}  x={f(r.get('x_px'),8)}  y={f(r.get('y_px'),8)}  lon={f(r.get('lon_deg'),10)}  lat={f(r.get('lat_deg'),10)}"

selected_idx=None
def refresh():
    xs,ys=[],[]
    for r in rows:
        try:
            x=float(r.get("x_px")); y=float(r.get("y_px"))
            if not (np.isnan(x) or np.isnan(y)): xs.append(x); ys.append(y)
        except: pass
    scat.set_offsets(np.column_stack([xs,ys]) if xs else np.empty((0,2)))
    for t in labels:
        try: t.remove()
        except: pass
    labels.clear()
    for i,(x,y) in enumerate(zip(xs,ys)):
        labels.append(ax_img.text(x+6, y-6, str(i+1), fontsize=9, color="deepskyblue", weight="bold"))
    list_text.set_text("\n".join(fmt_line(i,r) for i,r in enumerate(rows)))
    fig.canvas.draw_idle()

def add_row(_=None):
    global selected_idx, pending_xy
    try:
        lon=float(tb_lon.text.strip()); lat=float(tb_lat.text.strip())
    except: status.set_text("Enter lon/lat (or click on the map)."); fig.canvas.draw_idle(); return
    x_txt, y_txt = tb_x.text.strip(), tb_y.text.strip()
    if x_txt and y_txt:
        try: x=float(x_txt); y=float(y_txt)
        except: status.set_text("x_px/y_px must be numbers."); fig.canvas.draw_idle(); return
    elif pending_xy is not None: x,y=pending_xy
    else: status.set_text("Click image to capture x,y (or type)."); fig.canvas.draw_idle(); return
    name=tb_name.text.strip() or f"P{len(rows)+1}"
    rows.append({"name":name,"x_px":x,"y_px":y,"lon_deg":lon,"lat_deg":lat})
    tb_name.set_val(""); tb_x.set_val(""); tb_y.set_val("")
    pending_xy=None; selected_idx=None; refresh()

def update_row(_=None):
    global selected_idx
    if selected_idx is None or not (0<=selected_idx<len(rows)):
        status.set_text("Select a row (click in list) before Update."); fig.canvas.draw_idle(); return
    r=rows[selected_idx]
    for tb, key in [(tb_lon,"lon_deg"),(tb_lat,"lat_deg"),(tb_x,"x_px"),(tb_y,"y_px")]:
        txt=tb.text.strip()
        if txt:
            try: r[key]=float(txt)
            except: pass
    name=tb_name.text.strip()
    if name: r["name"]=name
    refresh()

def delete_row(_=None):
    global selected_idx
    if selected_idx is not None and 0<=selected_idx<len(rows):
        del rows[selected_idx]; selected_idx=None; refresh()
    else:
        status.set_text("Select a row to Delete."); fig.canvas.draw_idle()

def save_rows(_=None):
    save_csv(args.csv); status.set_text(f"Saved {len(rows)} rows → {args.csv}"); fig.canvas.draw_idle()

def load_rows(_=None):
    load_csv(args.csv); status.set_text(f"Loaded {len(rows)} rows from {args.csv}"); refresh()

def export_png(_=None):
    out=os.path.splitext(args.image)[0]+"_control_points_overlay.png"
    fig2,ax2=plt.subplots(figsize=(10,6))
    ax2.imshow(img); ax2.set_xlim(0,W); ax2.set_ylim(H,0); ax2.set_xticks([]); ax2.set_yticks([])
    xs=[r["x_px"] for r in rows if pd.notna(r.get("x_px"))]; ys=[r["y_px"] for r in rows if pd.notna(r.get("y_px"))]
    ax2.scatter(xs,ys,s=30,color="deepskyblue")
    for i,(x,y) in enumerate(zip(xs,ys)):
        ax2.text(x+6,y-6,str(i+1),fontsize=9,color="deepskyblue",weight="bold")
    ax2.set_title("Control points (numbers = row indices)")
    plt.tight_layout(); plt.savefig(out,dpi=160); plt.close(fig2)
    status.set_text(f"Exported overlay → {out}"); fig.canvas.draw_idle()

def on_click_img(event):
    global pending_xy, selected_idx
    if event.inaxes!=ax_img or event.button!=1: return
    if event.xdata is None or event.ydata is None: return
    pending_xy=(round(float(event.xdata),2), round(float(event.ydata),2))
    tb_x.set_val(str(pending_xy[0])); tb_y.set_val(str(pending_xy[1]))
    selected_idx=None
    status.set_text(f"Photo: x={pending_xy[0]}, y={pending_xy[1]} captured."); fig.canvas.draw_idle()

def on_click_map(event):
    if event.inaxes!=ax_map or event.button!=1: return
    if event.xdata is None or event.ydata is None: return
    lon=float(np.clip(event.xdata,-180,180)); lat=float(np.clip(event.ydata,-90,90))
    tb_lon.set_val(f"{lon:.6f}"); tb_lat.set_val(f"{lat:.6f}")
    status.set_text(f"Map: lon={lon:.6f}, lat={lat:.6f} captured."); fig.canvas.draw_idle()

def on_click_list(event):
    global selected_idx
    if event.inaxes!=list_ax or not rows: return
    bbox=list_ax.get_window_extent(renderer=fig.canvas.get_renderer())
    line_h_px=16.0; top=bbox.y1
    idx=int((top-event.y)/line_h_px)
    if 0<=idx<len(rows):
        selected_idx=idx
        r=rows[idx]
        tb_name.set_val(str(r.get("name","")))
        tb_lon.set_val("" if pd.isna(r.get("lon_deg")) else str(r.get("lon_deg")))
        tb_lat.set_val("" if pd.isna(r.get("lat_deg")) else str(r.get("lat_deg")))
        tb_x.set_val("" if pd.isna(r.get("x_px")) else str(r.get("x_px")))
        tb_y.set_val("" if pd.isna(r.get("y_px")) else str(r.get("y_px")))
        refresh()

btn_add.on_clicked(add_row); btn_upd.on_clicked(update_row)
btn_del.on_clicked(delete_row); btn_save.on_clicked(save_rows)
btn_load.on_clicked(load_rows); btn_exp.on_clicked(export_png)
fig.canvas.mpl_connect("button_press_event", on_click_img)
fig.canvas.mpl_connect("button_press_event", on_click_map)
fig.canvas.mpl_connect("button_press_event", on_click_list)

# init
load_csv(args.csv)
refresh()
plt.show()
