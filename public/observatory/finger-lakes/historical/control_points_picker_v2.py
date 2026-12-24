#!/usr/bin/env python3
"""
Point-and-click control-point picker (v2, tidier layout).

Usage:
  python control_points_picker_v2.py --image ISS031-E-123071_lrg.jpg --csv control_points.csv
"""

import argparse, os
import numpy as np
import pandas as pd
from PIL import Image
import matplotlib
import matplotlib.pyplot as plt
from matplotlib.widgets import TextBox, Button
from matplotlib.collections import LineCollection

# --- tweak this if your screen is HiDPI and things look tiny
# matplotlib.rcParams["figure.dpi"] = 120

ap = argparse.ArgumentParser()
ap.add_argument("--image", default="ISS031-E-123071_lrg.jpg")
ap.add_argument("--csv",   default="control_points.csv")
args = ap.parse_args()

if not os.path.exists(args.image):
    raise FileNotFoundError(f"Image not found: {args.image}")

# ------------ data model ------------
rows = []                # list of dicts
selected_idx = None
pending_click = None     # (x,y) captured from image

def load_csv(path):
    global rows
    if os.path.exists(path):
        df = pd.read_csv(path)
        cols = ["name","x_px","y_px","lon_deg","lat_deg"]
        df = df[[c for c in cols if c in df.columns]]
        for c in ["x_px","y_px","lon_deg","lat_deg"]:
            if c in df.columns:
                df[c] = pd.to_numeric(df[c], errors="coerce")
        rows = df.to_dict(orient="records")
    else:
        rows = []

def save_csv(path):
    df = pd.DataFrame(rows, columns=["name","x_px","y_px","lon_deg","lat_deg"])
    df.to_csv(path, index=False)

# ------------ figure & layout ------------
img = Image.open(args.image).convert("RGB")
w, h = img.size

plt.rcParams.update({
    "figure.figsize": (14, 8),     # bigger window
    "font.size": 10,
})

fig = plt.figure(constrained_layout=False)
fig.canvas.manager.set_window_title("Control Points Picker (v2)")

# Main layout: image on left (75%), UI panel on right (25%)
gs = fig.add_gridspec(1, 2, width_ratios=[3, 1], wspace=0.03)
ax_img = fig.add_subplot(gs[0, 0])
ax_panel = fig.add_subplot(gs[0, 1])
ax_panel.set_axis_off()

ax_img.set_title(os.path.basename(args.image), pad=8)
ax_img.imshow(img)
ax_img.set_xlim(0, w)
ax_img.set_ylim(h, 0)
ax_img.set_xticks([]); ax_img.set_yticks([])

status = fig.text(0.02, 0.01, "Click on the image to capture (x,y)", fontsize=9)

# Scatter + lines
scat = ax_img.scatter([], [], s=30)
scat.set_offsets(np.empty((0, 2)))
lines = LineCollection([], linewidths=0.8)
ax_img.add_collection(lines)

# --------- panel: helper to place widgets inside the right column ----------
# We'll place child axes in normalized coords within ax_panel, so layout
# won’t overlap no matter the screen DPI.
P_LEFT  = 0.02
P_RIGHT = 0.98
Y       = 0.97         # start near top, go downward
GAP     = 0.012
ROW_H   = 0.065        # control height (textbox/button)

def place_row(h=ROW_H):
    """Return a child axes occupying next row in the panel."""
    global Y
    y1 = Y - h
    ax = fig.add_axes([
        ax_panel.get_position().x0 + P_LEFT  * ax_panel.get_position().width,
        ax_panel.get_position().y0 + y1      * ax_panel.get_position().height,
        (P_RIGHT - P_LEFT) * ax_panel.get_position().width,
        h                   * ax_panel.get_position().height
    ])
    Y = y1 - GAP
    return ax

# Text boxes (stacked cleanly)
ax_name = place_row();  box_name = TextBox(ax_name, "name:   ", initial="")
ax_lon  = place_row();  box_lon  = TextBox(ax_lon,  "lon_deg:", initial="")
ax_lat  = place_row();  box_lat  = TextBox(ax_lat,  "lat_deg:", initial="")
ax_x    = place_row();  box_x    = TextBox(ax_x,    "x_px:   ", initial="")
ax_y    = place_row();  box_y    = TextBox(ax_y,    "y_px:   ", initial="")

# Buttons (two per row)
ROW_H_BTN = 0.06
def place_button_row():
    global Y
    y1 = Y - ROW_H_BTN
    x0 = ax_panel.get_position().x0
    y0 = ax_panel.get_position().y0
    w0 = ax_panel.get_position().width
    h0 = ax_panel.get_position().height
    # two side-by-side buttons
    axL = fig.add_axes([x0 + P_LEFT*w0,             y0 + y1*h0, 0.46*(P_RIGHT-P_LEFT)*w0, ROW_H_BTN*h0])
    axR = fig.add_axes([x0 + (P_LEFT+0.52*(P_RIGHT-P_LEFT))*w0, y0 + y1*h0, 0.46*(P_RIGHT-P_LEFT)*w0, ROW_H_BTN*h0])
    Y = y1 - GAP
    return axL, axR

ax_add, ax_del = place_button_row()
ax_save, ax_load = place_button_row()

btn_add  = Button(ax_add,  "Add")
btn_del  = Button(ax_del,  "Delete")
btn_save = Button(ax_save, "Save CSV")
btn_load = Button(ax_load, "Load CSV")

# List occupies all remaining space
LIST_MARGIN = 0.03
x0 = ax_panel.get_position().x0
y0 = ax_panel.get_position().y0
w0 = ax_panel.get_position().width
h0 = ax_panel.get_position().height
ax_list = fig.add_axes([x0 + (P_LEFT+LIST_MARGIN)*w0,
                        y0 + 0.04*h0,   # keep tiny bottom margin
                        (P_RIGHT-P_LEFT-2*LIST_MARGIN)*w0,
                        (Y-0.05)*h0])
ax_list.set_facecolor("#f7f7f7")
ax_list.set_xticks([]); ax_list.set_yticks([])
list_text = ax_list.text(0.02, 0.98, "", va="top", family="monospace", fontsize=9)

# ---------- behavior ----------
def refresh_plot():
    xs, ys = [], []
    for r in rows:
        x = r.get("x_px"); y = r.get("y_px")
        if x is not None and y is not None and pd.notna(x) and pd.notna(y):
            try:
                xs.append(float(x)); ys.append(float(y))
            except Exception:
                pass
    scat.set_offsets(np.column_stack([xs, ys]) if xs else np.empty((0, 2)))
    lines.set_segments([])

    # list text
    linestr = []
    for i, r in enumerate(rows):
        def f(v, width):  # compact formatter
            return f"{v:.2f}".rjust(width) if isinstance(v, (int, float)) and not pd.isna(v) else str(v).rjust(width)
        name = (r.get("name") or "")[:12]
        lab = f"{i+1:02d}. {name:<12}  x={f(r.get('x_px'),6)}  y={f(r.get('y_px'),6)}  lon={f(r.get('lon_deg'),10)} lat={f(r.get('lat_deg'),10)}"
        lab = ("▸ " if selected_idx == i else "  ") + lab
        linestr.append(lab)
    list_text.set_text("\n".join(linestr))
    fig.canvas.draw_idle()

def on_add(_=None):
    global rows, pending_click, selected_idx
    # lon/lat required
    try:
        lon = float(box_lon.text.strip()); lat = float(box_lat.text.strip())
    except Exception:
        status.set_text("Enter valid lon_deg / lat_deg (decimal degrees).")
        fig.canvas.draw_idle(); return

    # x/y: take typed values if present, else last click
    x_txt, y_txt = box_x.text.strip(), box_y.text.strip()
    if x_txt and y_txt:
        try:
            x = float(x_txt); y = float(y_txt)
        except Exception:
            status.set_text("x_px / y_px must be numbers.")
            fig.canvas.draw_idle(); return
    elif pending_click is not None:
        x, y = pending_click
    else:
        status.set_text("Left-click the image to capture x_px,y_px (or type them), then Add.")
        fig.canvas.draw_idle(); return

    name = box_name.text.strip() or f"P{len(rows)+1}"
    rows.append({"name": name, "x_px": x, "y_px": y, "lon_deg": lon, "lat_deg": lat})

    # clear input (keep lon/lat for convenience)
    box_name.set_val("")
    box_x.set_val(""); box_y.set_val("")
    pending_click = None; selected_idx = None
    refresh_plot()

def on_delete(_=None):
    global rows, selected_idx
    if selected_idx is not None and 0 <= selected_idx < len(rows):
        del rows[selected_idx]
        selected_idx = None
        refresh_plot()
    else:
        status.set_text("Click a row in the list to select, then Delete.")
        fig.canvas.draw_idle()

def on_save(_=None):
    save_csv(args.csv)
    status.set_text(f"Saved to {args.csv} ({len(rows)} rows)."); fig.canvas.draw_idle()

def on_load(_=None):
    load_csv(args.csv)
    status.set_text(f"Loaded {args.csv} ({len(rows)} rows).")
    refresh_plot()

def on_click_image(event):
    global pending_click, selected_idx
    if event.inaxes != ax_img: return
    if event.button == 1 and event.xdata is not None and event.ydata is not None:
        pending_click = (round(float(event.xdata),2), round(float(event.ydata),2))
        box_x.set_val(str(pending_click[0])); box_y.set_val(str(pending_click[1]))
        selected_idx = None
        status.set_text(f"Selected pixel: x={pending_click[0]}, y={pending_click[1]}. Now enter name/lon/lat → Add.")
        fig.canvas.draw_idle()

def on_move(event):
    if event.inaxes == ax_img and event.xdata is not None and event.ydata is not None:
        status.set_text(f"x={event.xdata:.1f}, y={event.ydata:.1f}  |  Left-click to capture; fill name/lon/lat → Add")
        fig.canvas.draw_idle()

def on_click_list(event):
    # select approximate row by Y coordinate in list axis
    global selected_idx
    if event.inaxes != ax_list: return
    if not rows: return
    # estimate which line was clicked
    renderer = fig.canvas.get_renderer()
    bbox = list_text.get_window_extent(renderer=renderer)
    total_lines = len(rows)
    if total_lines == 0: return
    # line height heuristic from font size
    line_h_px = 14.0
    # compute top of first line in display coords
    top_y = bbox.y1
    clicked = int((top_y - event.y) / line_h_px)
    if 0 <= clicked < total_lines:
        selected_idx = clicked
        refresh_plot()

btn_add.on_clicked(on_add)
btn_del.on_clicked(on_delete)
btn_save.on_clicked(on_save)
btn_load.on_clicked(on_load)
fig.canvas.mpl_connect("button_press_event", on_click_image)
fig.canvas.mpl_connect("motion_notify_event", on_move)
fig.canvas.mpl_connect("button_press_event", on_click_list)

# init from CSV if present
load_csv(args.csv)
refresh_plot()
plt.show()
