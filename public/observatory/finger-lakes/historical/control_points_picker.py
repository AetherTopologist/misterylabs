#!/usr/bin/env python3
"""
Point-and-click control-point picker for ISS031-E-123071_lrg.jpg.

Features
- Left-click the image to capture (x_px, y_px)
- Type name / lon / lat in the text boxes and click [Add] to append a row
- Rows list live on the right; select a row and [Delete] to remove
- [Save CSV] writes/overwrites control_points.csv (or a custom path)
- [Load CSV] loads existing rows so you can resume editing
- Pan/zoom with usual Matplotlib shortcuts (scroll wheel, right-drag)
- Status bar shows current cursor pixel coordinates

Usage:
    python control_points_picker.py --image ISS031-E-123071_lrg.jpg \
        --csv control_points.csv
"""

import argparse
import os
import pandas as pd
import numpy as np
from PIL import Image
import matplotlib.pyplot as plt
from matplotlib.widgets import TextBox, Button
from matplotlib.collections import LineCollection

# ---- CLI ----
ap = argparse.ArgumentParser()
ap.add_argument("--image", default="ISS031-E-123071_lrg.jpg", help="Input image file")
ap.add_argument("--csv", default="control_points.csv", help="CSV path to load/save")
args = ap.parse_args()

if not os.path.exists(args.image):
    raise FileNotFoundError(f"Image not found: {args.image}")

# ---- Data model ----
rows = []  # list of dicts: {name, x_px, y_px, lon_deg, lat_deg}
selected_idx = None
pending_click = None  # (x, y) after a left click awaiting entry

def load_csv(path):
    global rows
    if os.path.exists(path):
        df = pd.read_csv(path)
        # keep only valid columns if present
        cols = ["name","x_px","y_px","lon_deg","lat_deg"]
        df = df[[c for c in cols if c in df.columns]]
        # coerce numeric where applicable
        for c in ["x_px","y_px","lon_deg","lat_deg"]:
            if c in df.columns:
                df[c] = pd.to_numeric(df[c], errors="coerce")
        rows = df.to_dict(orient="records")
    else:
        rows = []

def save_csv(path):
    df = pd.DataFrame(rows, columns=["name","x_px","y_px","lon_deg","lat_deg"])
    df.to_csv(path, index=False)

# ---- UI ----
img = Image.open(args.image).convert("RGB")
w, h = img.size

plt.rcParams["figure.figsize"] = (12, 7)
fig = plt.figure(constrained_layout=False)
fig.canvas.manager.set_window_title("Control Points Picker")

# Layout: main axes for image, a narrow right pane for widgets
gs = fig.add_gridspec(1, 2, width_ratios=[4, 1], wspace=0.02)
ax_img = fig.add_subplot(gs[0, 0])
ax_ui  = fig.add_subplot(gs[0, 1])
ax_img.set_title(os.path.basename(args.image))
ax_img.imshow(img)
ax_img.set_xlim(0, w)
ax_img.set_ylim(h, 0)
ax_img.set_xticks([]); ax_img.set_yticks([])
ax_ui.axis("off")

# status text under image
status = fig.text(0.02, 0.01, "Click on the image to capture (x,y)", fontsize=9)

# scatter for points and optional line connection (just for visibility)
scat = ax_img.scatter([], [], s=30)
scat.set_offsets(np.empty((0, 2)))   # <-- add this line
lines = LineCollection([], linewidths=0.8)
ax_img.add_collection(lines)

# --- Widgets in right column ---
ui_y = 0.92
def add_box(label, init="", height=0.055):
    global ui_y
    ax = fig.add_axes([0.72, ui_y, 0.26, height])
    ui_y -= (height + 0.01)
    tb = TextBox(ax, label, initial=init)
    return tb

box_name = add_box("name: ", "")
box_lon  = add_box("lon_deg: ", "")
box_lat  = add_box("lat_deg: ", "")
box_x    = add_box("x_px: ", "")
box_y    = add_box("y_px: ", "")

# Buttons
def add_btn(label, cb):
    global ui_y
    axb = fig.add_axes([0.72, ui_y, 0.12, 0.055])
    ui_y -= (0.065)
    btn = Button(axb, label)
    btn.on_clicked(cb)
    return btn

btn_add   = add_btn("Add",   lambda evt: on_add())
btn_del   = add_btn("Delete",lambda evt: on_delete())
btn_save  = add_btn("Save CSV", lambda evt: on_save())
btn_load  = add_btn("Load CSV", lambda evt: on_load())

# rows list (simple text area)
ax_list = fig.add_axes([0.72, 0.05, 0.26, 0.40])
ax_list.set_facecolor("#f9f9f9")
ax_list.set_xticks([]); ax_list.set_yticks([])
list_text = ax_list.text(0.02, 0.98, "", va="top", family="monospace", fontsize=9)

def refresh_plot():
    # gather numeric points safely
    xs, ys = [], []
    for r in rows:
        x = r.get("x_px"); y = r.get("y_px")
        if x is not None and y is not None and pd.notna(x) and pd.notna(y):
            try:
                xs.append(float(x)); ys.append(float(y))
            except Exception:
                pass

    # set scatter offsets as Nx2 array, or 0x2 when empty
    if len(xs):
        offsets = np.column_stack([xs, ys])
    else:
        offsets = np.empty((0, 2))
    scat.set_offsets(offsets)

    # no connecting lines (keep minimal)
    lines.set_segments([])

    # update list panel
    linestr = []
    for i, r in enumerate(rows):
        lab = f"{i+1:02d}. {r.get('name',''):<12}  x={r.get('x_px')!s:<6} y={r.get('y_px')!s:<6}  lon={r.get('lon_deg')!s:<10} lat={r.get('lat_deg')!s:<10}"
        lab = ("▸ " if selected_idx == i else "  ") + lab
        linestr.append(lab)
    list_text.set_text("\n".join(linestr))

    fig.canvas.draw_idle()

def on_add():
    global rows, pending_click, selected_idx
    # prefer filled x/y; if empty but a click is pending, use that
    try:
        name = box_name.text.strip()
        lon = float(box_lon.text.strip())
        lat = float(box_lat.text.strip())
    except Exception:
        status.set_text("Enter valid lon_deg / lat_deg (decimal degrees).")
        fig.canvas.draw_idle()
        return
    # x/y
    x_txt = box_x.text.strip()
    y_txt = box_y.text.strip()
    if x_txt and y_txt:
        try:
            x = float(x_txt); y = float(y_txt)
        except Exception:
            status.set_text("x_px / y_px must be numbers.")
            fig.canvas.draw_idle()
            return
    elif pending_click is not None:
        x, y = pending_click
    else:
        status.set_text("Click the image to select x_px, y_px (or type them), then Add.")
        fig.canvas.draw_idle()
        return

    rows.append({"name": name, "x_px": x, "y_px": y, "lon_deg": lon, "lat_deg": lat})
    # clear fields except lon/lat (often similar points)
    box_name.set_val("")
    box_x.set_val("")
    box_y.set_val("")
    pending_click = None
    selected_idx = None
    refresh_plot()

def on_delete():
    global rows, selected_idx
    if selected_idx is not None and 0 <= selected_idx < len(rows):
        del rows[selected_idx]
        selected_idx = None
        refresh_plot()
    else:
        status.set_text("Click a row number in the list to select, then Delete.")
        fig.canvas.draw_idle()

def on_save():
    save_csv(args.csv)
    status.set_text(f"Saved to {args.csv} ({len(rows)} rows).")
    fig.canvas.draw_idle()

def on_load():
    load_csv(args.csv)
    status.set_text(f"Loaded {args.csv} ({len(rows)} rows).")
    refresh_plot()

# Mouse & list selection
def on_click_image(event):
    global pending_click, selected_idx
    if event.inaxes != ax_img: 
        return
    if event.button == 1 and event.xdata is not None and event.ydata is not None:
        x = float(event.xdata); y = float(event.ydata)
        pending_click = (round(x, 2), round(y, 2))
        box_x.set_val(str(pending_click[0]))
        box_y.set_val(str(pending_click[1]))
        status.set_text(f"Selected pixel: x={pending_click[0]}, y={pending_click[1]}. Now fill name/lon/lat and click Add.")
        fig.canvas.draw_idle()

def on_move(event):
    if event.inaxes == ax_img and event.xdata is not None and event.ydata is not None:
        status.set_text(f"x={event.xdata:.1f}, y={event.ydata:.1f}   |  Left-click to capture, then fill name/lon/lat → Add")
        fig.canvas.draw_idle()

def on_click_list(event):
    # crude mapping: estimate line based on y click in list axis
    global selected_idx
    if event.inaxes != ax_list:
        return
    if not rows:
        return
    # figure out which line was clicked
    ymin, ymax = ax_list.get_window_extent().ymin, ax_list.get_window_extent().ymax
    # invert mapping using text line height guess
    bbox = list_text.get_window_extent(renderer=fig.canvas.get_renderer())
    line_h = 14  # px heuristic
    n = len(rows)
    clicked_line = int((ymax - event.y) / line_h)
    if 0 <= clicked_line < n:
        selected_idx = clicked_line
        refresh_plot()

fig.canvas.mpl_connect('button_press_event', on_click_image)
fig.canvas.mpl_connect('motion_notify_event', on_move)
fig.canvas.mpl_connect('button_press_event', on_click_list)

# Init data if CSV exists
load_csv(args.csv)
refresh_plot()

plt.show()
