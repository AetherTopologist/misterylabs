/** Historical Finger Lakes landmarks. Names and files are the archive, not a renamed set. */
export type ControlPoint = {
  name: string;
  x: number;
  y: number;
  lon: number;
  lat: number;
};

export type ControlSetId = "control_points.csv" | "control_points_23x.csv" | "control_points 15x.csv";

export type ControlSet = {
  id: ControlSetId;
  file: string;
  count: number;
  note: string;
  points: ControlPoint[];
};

export const CONTROL_SETS: readonly ControlSet[] = [
  {
    id: "control_points.csv",
    file: "control_points.csv",
    count: 24,
    note: "Latest archived landmark table. Twenty-four rows. Not a rename of the earlier tables.",
    points: [
    { name: "ontario A1", x: 809.53, y: 757.22, lon: -76.923056, lat: 43.221667 },
    { name: "OntarioB", x: 773.65, y: 683.9, lon: -77.5280555556, lat: 43.1761111111 },
    { name: "FingerC-Left", x: 635.71, y: 810.93, lon: -76.4652777778, lat: 42.7552777778 },
    { name: "FingerE_Left", x: 476.08, y: 751.22, lon: -76.8647222222, lat: 42.3858333333 },
    { name: "EerieA", x: 445.37, y: 330.1, lon: -81.8591666667, lat: 42.2552777778 },
    { name: "HuronA", x: 1108.19, y: 432.73, lon: -80.9425, lat: 44.578611111 },
    { name: "HuronB", x: 788.48, y: 282.24, lon: -83.684722222, lat: 43.584444444 },
    { name: "EerieB", x: 238.37, y: 316.74, lon: -82.005278, lat: 41.5147 },
    { name: "OntarioC", x: 1163.04, y: 890.62, lon: -76.068055, lat: 43.970833 },
    { name: "OntarioD", x: 749.28, y: 466.06, lon: -79.92, lat: 43.2711 },
    { name: "EerieC", x: 520.81, y: 444.47, lon: -80.0452, lat: 42.54889 },
    { name: "HuronC", x: 1148.87, y: 332.96, lon: -83.2661, lat: 45.02305 },
    { name: "FingerF-right", x: 664.27, y: 707.79, lon: -77.27055, lat: 42.8747 },
    { name: "keyuka_RtBtm", x: 581.32, y: 729.52, lon: -77.066944, lat: 42.65278 },
    { name: "Lake_Simcoe-E1", x: 1154.07, y: 553.82, lon: -79.1933, lat: 44.47388 },
    { name: "Huron_S-A", x: 703.59, y: 343.73, lon: -82.0175, lat: 43.21583 },
    { name: "Huron-S_B", x: 671.31, y: 335.45, lon: -82.14972, lat: 43.0925 },
    { name: "Huron-S_C", x: 645.59, y: 320.95, lon: -82.41972, lat: 43.004167 },
    { name: "Ontario-N_A", x: 1161.67, y: 785.19, lon: -76.843888, lat: 44.11194 },
    { name: "LakeOneida-NE_A", x: 863.45, y: 931.3, lon: -75.7375, lat: 43.2236 },
    { name: "LakeOneida-SE_A", x: 838.39, y: 923.85, lon: -75.77638, lat: 43.173055 },
    { name: "LikeOneida-W_A", x: 840.0, y: 875.34, lon: -76.079722, lat: 43.20861 },
    { name: "LakeEerie-NW_A", x: 360.16, y: 299.26, lon: -82.5086, lat: 41.9088 },
    { name: "LakeSimcoe-B", x: 1166.64, y: 560.0, lon: -79.11861, lat: 44.5067 },
    ],
  },
  {
    id: "control_points_23x.csv",
    file: "control_points_23x.csv",
    count: 22,
    note: "Earlier table. Twenty-two rows. LakeEerie-NW_A and LakeSimcoe-B are not in this file.",
    points: [
    { name: "ontario A1", x: 809.53, y: 757.22, lon: -76.923056, lat: 43.221667 },
    { name: "OntarioB", x: 773.65, y: 683.9, lon: -77.5280555556, lat: 43.1761111111 },
    { name: "FingerC-Left", x: 635.71, y: 810.93, lon: -76.4652777778, lat: 42.7552777778 },
    { name: "FingerE_Left", x: 476.08, y: 751.22, lon: -76.8647222222, lat: 42.3858333333 },
    { name: "EerieA", x: 445.37, y: 330.1, lon: -81.8591666667, lat: 42.2552777778 },
    { name: "HuronA", x: 1108.19, y: 432.73, lon: -80.9425, lat: 44.578611111 },
    { name: "HuronB", x: 788.48, y: 282.24, lon: -83.684722222, lat: 43.584444444 },
    { name: "EerieB", x: 238.37, y: 316.74, lon: -82.005278, lat: 41.5147 },
    { name: "OntarioC", x: 1163.04, y: 890.62, lon: -76.068055, lat: 43.970833 },
    { name: "OntarioD", x: 749.28, y: 466.06, lon: -79.92, lat: 43.2711 },
    { name: "EerieC", x: 520.81, y: 444.47, lon: -80.0452, lat: 42.54889 },
    { name: "HuronC", x: 1148.87, y: 332.96, lon: -83.2661, lat: 45.02305 },
    { name: "FingerF-right", x: 664.27, y: 707.79, lon: -77.27055, lat: 42.8747 },
    { name: "keyuka_RtBtm", x: 581.32, y: 729.52, lon: -77.066944, lat: 42.65278 },
    { name: "Lake_Simcoe-E1", x: 1154.07, y: 553.82, lon: -79.1933, lat: 44.47388 },
    { name: "Huron_S-A", x: 703.59, y: 343.73, lon: -82.0175, lat: 43.21583 },
    { name: "Huron-S_B", x: 671.31, y: 335.45, lon: -82.14972, lat: 43.0925 },
    { name: "Huron-S_C", x: 645.59, y: 320.95, lon: -82.41972, lat: 43.004167 },
    { name: "Ontario-N_A", x: 1161.67, y: 785.19, lon: -76.843888, lat: 44.11194 },
    { name: "LakeOneida-NE_A", x: 863.45, y: 931.3, lon: -75.7375, lat: 43.2236 },
    { name: "LakeOneida-SE_A", x: 838.39, y: 923.85, lon: -75.77638, lat: 43.173055 },
    { name: "LikeOneida-W_A", x: 840.0, y: 875.34, lon: -76.079722, lat: 43.20861 },
    ],
  },
  {
    id: "control_points 15x.csv",
    file: "control_points 15x.csv",
    count: 14,
    note: "Earlier table. Fourteen rows. The archived leave-one-out file was computed on these names.",
    points: [
    { name: "ontario A1", x: 809.53, y: 757.22, lon: -76.923056, lat: 43.221667 },
    { name: "OntarioB", x: 773.65, y: 683.9, lon: -77.5280555556, lat: 43.1761111111 },
    { name: "FingerC-Left", x: 635.71, y: 810.93, lon: -76.4652777778, lat: 42.7552777778 },
    { name: "FingerE_Left", x: 476.08, y: 751.22, lon: -76.8647222222, lat: 42.3858333333 },
    { name: "EerieA", x: 445.37, y: 330.1, lon: -81.8591666667, lat: 42.2552777778 },
    { name: "HuronA", x: 1108.19, y: 432.73, lon: -80.9425, lat: 44.578611111 },
    { name: "HuronB", x: 788.48, y: 282.24, lon: -83.684722222, lat: 43.584444444 },
    { name: "EerieB", x: 238.37, y: 316.74, lon: -82.005278, lat: 41.5147 },
    { name: "OntarioC", x: 1163.04, y: 890.62, lon: -76.068055, lat: 43.970833 },
    { name: "OntarioD", x: 749.28, y: 466.06, lon: -79.92, lat: 43.2711 },
    { name: "EerieC", x: 520.81, y: 444.47, lon: -80.0452, lat: 42.54889 },
    { name: "HuronC", x: 1148.87, y: 332.96, lon: -83.2661, lat: 45.02305 },
    { name: "FingerF-right", x: 664.27, y: 707.79, lon: -77.27055, lat: 42.8747 },
    { name: "keyuka_RtBtm", x: 581.32, y: 729.52, lon: -77.066944, lat: 42.65278 },
    ],
  },
];

export const DEFAULT_CONTROL_SET: ControlSetId = "control_points.csv";

export type HistoricalLooRow = {
  name: string;
  lonErrDeg: number;
  latErrDeg: number;
  errKm: number;
};

/** Archived ISS031-E-123071_lrg_tps_LOO_errors.csv. Fourteen rows, same order as control_points 15x.csv. */
export const HISTORICAL_LOO: readonly HistoricalLooRow[] = [
    { name: "ontario A1", lonErrDeg: 0.017865017242073122, latErrDeg: -0.015051752424028564, errKm: 2.212963775274745 },
    { name: "OntarioB", lonErrDeg: 0.026102023028556687, latErrDeg: 0.005868945092018407, errKm: 2.214820597454009 },
    { name: "FingerC-Left", lonErrDeg: 0.13032139779866725, latErrDeg: -0.013583630391188706, errKm: 10.748043963718978 },
    { name: "FingerE_Left", lonErrDeg: 0.10008439730025032, latErrDeg: -0.07979570454796914, errKm: 12.098873853436809 },
    { name: "EerieA", lonErrDeg: 0.010759272878345882, latErrDeg: 0.04532706397971964, errKm: 5.117280822148475 },
    { name: "HuronA", lonErrDeg: -0.7062891304049828, latErrDeg: 0.11070862656287517, errKm: 57.22634395772058 },
    { name: "HuronB", lonErrDeg: 0.9097823436850376, latErrDeg: 0.036524639050867336, errKm: 73.36835828495494 },
    { name: "EerieB", lonErrDeg: 0.011172489231171312, latErrDeg: 0.08024330003473779, errKm: 8.970947987608312 },
    { name: "OntarioC", lonErrDeg: 0.8042818371489489, latErrDeg: 0.3417639032842459, errKm: 74.58514054563526 },
    { name: "OntarioD", lonErrDeg: -0.3437332548542855, latErrDeg: 0.002785943040088057, errKm: 27.83077519085841 },
    { name: "EerieC", lonErrDeg: -0.16143481738565413, latErrDeg: -0.04189522986665395, errKm: 14.025041124915408 },
    { name: "HuronC", lonErrDeg: 0.7185322748684513, latErrDeg: -0.19961342248138436, errKm: 60.769705775197885 },
    { name: "FingerF-right", lonErrDeg: -0.015158836872529946, latErrDeg: 0.0019000005996616665, errKm: 1.2531884170720684 },
    { name: "keyuka_RtBtm", lonErrDeg: -0.023296483733005857, latErrDeg: 0.014437957359518805, errKm: 2.491258672306363 },
];

export function controlSet(id: ControlSetId): ControlSet {
  const found = CONTROL_SETS.find((set) => set.id === id);
  if (!found) throw new Error(`Unknown control set ${id}`);
  return found;
}
