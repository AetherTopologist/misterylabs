#!/usr/bin/env python3
"""
Warp a lon/lat graticule into the ISS image using TPS fit from control_points.csv.

Outputs:
  <image>_graticule_overlay.png   (warped meridians/parallels)
  <image>_tps_LOO_errors.csv      (leave-one-out per-point errors)
  prints LOO RMSE in km

Usage:
  python warp_graticule_overlay.py --image ISS031-E-123071_lrg.jpg --csv control_points.csv --lon-step 1 --lat-step 1
"""

import argparse, os, json, math
import numpy as np
import pandas as pd
from PIL import Image
import matplotlib.pyplot as plt

def _U(r2):
    with np.errstate(divide="ignore", invalid="ignore"):
        out = r2 * np.log(r2 + 1e-300)
    out[r2==0] = 0.0
    return out

def tps_fit(ctrl_xy, values, lam=1e-3):
    N = ctrl_xy.shape[0]
    dx = ctrl_xy[:,None,0] - ctrl_xy[None,:,0]
    dy = ctrl_xy[:,None,1] - ctrl_xy[None,:,1]
    r2 = dx*dx + dy*dy
    K  = _U(r2)
    P  = np.c_[np.ones((N,1)), ctrl_xy]
    A = np.zeros((N+3, N+3))
    A[:N,:N] = K + lam*np.eye(N)
    A[:N,N:] = P
    A[N:,:N] = P.T
    b = np.zeros(N+3)
    b[:N] = values
    sol = np.linalg.solve(A,b)
    w = sol[:N]; a = sol[N:]
    return w,a

def tps_fit_bidir(xy_img, lonlat, lam=1e-3):
    w_lon,a_lon = tps_fit(xy_img, lonlat[:,0], lam)
    w_lat,a_lat = tps_fit(xy_img, lonlat[:,1], lam)
    w_x,a_x = tps_fit(lonlat, xy_img[:,0], lam)
    w_y,a_y = tps_fit(lonlat, xy_img[:,1], lam)
    return {"fwd":{"ctrl":xy_img,"w_lon":w_lon,"a_lon":a_lon,"w_lat":w_lat,"a_lat":a_lat},
            "inv":{"ctrl":lonlat,"w_x":w_x,"a_x":a_x,"w_y":w_y,"a_y":a_y}}

def tps_eval(ctrl_xy,w,a,qxy):
    dx = qxy[:,None,0] - ctrl_xy[None,:,0]
    dy = qxy[:,None,1] - ctrl_xy[None,:,1]
    r2 = dx*dx + dy*dy
    K  = _U(r2)
    P  = np.c_[np.ones((qxy.shape[0],1)), qxy]
    return K.dot(w) + P.dot(a)

def eval_fwd(model, qxy):    # image -> lon/lat
    lon = tps_eval(model["fwd"]["ctrl"], model["fwd"]["w_lon"], model["fwd"]["a_lon"], qxy)
    lat = tps_eval(model["fwd"]["ctrl"], model["fwd"]["w_lat"], model["fwd"]["a_lat"], qxy)
    return np.c_[lon,lat]
def eval_inv(model, qll):    # lon/lat -> image
    x = tps_eval(model["inv"]["ctrl"], model["inv"]["w_x"], model["inv"]["a_x"], qll)
    y = tps_eval(model["inv"]["ctrl"], model["inv"]["w_y"], model["inv"]["a_y"], qll)
    return np.c_[x,y]

ap = argparse.ArgumentParser()
ap.add_argument("--image", required=True)
ap.add_argument("--csv",   default="control_points.csv")
ap.add_argument("--lon-step", type=float, default=1.0)
ap.add_argument("--lat-step", type=float, default=1.0)
ap.add_argument("--lam", type=float, default=1e-2)
ap.add_argument("--lon-min", type=float, default=None)
ap.add_argument("--lon-max", type=float, default=None)
ap.add_argument("--lat-min", type=float, default=None)
ap.add_argument("--lat-max", type=float, default=None)
args = ap.parse_args()

if not os.path.exists(args.image): raise FileNotFoundError(args.image)
if not os.path.exists(args.csv):   raise FileNotFoundError(args.csv)

df = pd.read_csv(args.csv)
df = df[["name","x_px","y_px","lon_deg","lat_deg"]].dropna()
xy = df[["x_px","y_px"]].to_numpy(float)
ll = df[["lon_deg","lat_deg"]].to_numpy(float)
if len(df) < 6: raise RuntimeError("Need at least 6 control points.")

# Fit TPS
#model = tps_fit_bidir(xy, ll, lam=1e-3)
model = tps_fit_bidir(xy, ll, lam=args.lam)

# LOO validation
rows = []
for i in range(len(df)):
    m = np.ones(len(df), dtype=bool); m[i] = False
    #mdl = tps_fit_bidir(xy[m], ll[m], lam=1e-3)
    mdl   = tps_fit_bidir(xy[m], ll[m], lam=args.lam)  # in LOO
    pred = eval_fwd(mdl, xy[i:i+1])[0]
    lon_err = pred[0] - ll[i,0]; lat_err = pred[1] - ll[i,1]
    # haversine
    R = 6371.0
    dlat = np.radians(lat_err); dlon = np.radians(lon_err)
    a = np.sin(dlat/2)**2 + np.cos(np.radians(ll[i,1]))*np.cos(np.radians(pred[1]))*np.sin(dlon/2)**2
    c = 2*np.arctan2(np.sqrt(a), np.sqrt(1-a))
    km = R*c
    rows.append({"name":df.iloc[i]["name"],"lon_err_deg":lon_err,"lat_err_deg":lat_err,"err_km":km})
df_loo = pd.DataFrame(rows)
df_loo.to_csv(os.path.splitext(args.image)[0]+"_tps_LOO_errors.csv", index=False)
print(f"LOO RMSE: {np.sqrt(np.mean(df_loo['err_km']**2)):.2f} km")

# Build a graticule over the lon/lat span of your control points (with small padding)
#lon_min, lon_max = ll[:,0].min()-1.5, ll[:,0].max()+1.5
#lat_min, lat_max = ll[:,1].min()-1.0, ll[:,1].max()+1.0
lon_min = args.lon_min if args.lon_min is not None else ll[:,0].min()-1.0
lon_max = args.lon_max if args.lon_max is not None else ll[:,0].max()+1.0
lat_min = args.lat_min if args.lat_min is not None else ll[:,1].min()-0.8
lat_max = args.lat_max if args.lat_max is not None else ll[:,1].max()+0.8
lon_lines = np.arange(np.floor(lon_min), np.ceil(lon_max)+1e-6, args.lon_step)
lat_lines = np.arange(np.floor(lat_min), np.ceil(lat_max)+1e-6, args.lat_step)

# Render
arr = np.asarray(Image.open(args.image).convert("RGB"))
H,W,_ = arr.shape
fig,ax = plt.subplots(figsize=(10,6))
ax.imshow(arr)
# Parallels
for lat in lat_lines:
    lons = np.linspace(lon_lines.min(), lon_lines.max(), 400)
    ll_line = np.c_[lons, np.full_like(lons, lat)]
    xy_line = eval_inv(model, ll_line)
    m = (xy_line[:,0]>=0)&(xy_line[:,0]<=W-1)&(xy_line[:,1]>=0)&(xy_line[:,1]<=H-1)
    if m.sum()>2:
        ax.plot(xy_line[m,0], xy_line[m,1], linewidth=0.8)
        if m.sum()>0:
            ax.text(xy_line[m,0][0]+4, xy_line[m,1][0]-4, f"lat {lat:.1f}°", fontsize=7)
# Meridians
for lon in lon_lines:
    lats = np.linspace(lat_lines.min(), lat_lines.max(), 400)
    ll_line = np.c_[np.full_like(lats, lon), lats]
    xy_line = eval_inv(model, ll_line)
    m = (xy_line[:,0]>=0)&(xy_line[:,0]<=W-1)&(xy_line[:,1]>=0)&(xy_line[:,1]<=H-1)
    if m.sum()>2:
        ax.plot(xy_line[m,0], xy_line[m,1], linewidth=0.8)
        if m.sum()>0:
            ax.text(xy_line[m,0][0]+4, xy_line[m,1][0]-4, f"lon {lon:.1f}°", fontsize=7)

ax.set_xlim(0,W); ax.set_ylim(H,0)
ax.set_title("Warped graticule (TPS from control points)")
plt.tight_layout()
out = os.path.splitext(args.image)[0]+"_graticule_overlay.png"
plt.savefig(out, dpi=160)
plt.close(fig)
print(f"Wrote {out}")
