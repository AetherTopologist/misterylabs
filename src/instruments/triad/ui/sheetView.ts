import { useSyncExternalStore } from "react";

/** Display choices only. Never written into the solver, the ride, or a field sample. */
export type InstrumentSheet = "journey" | "formation" | "fields" | "material" | "metric" | "laboratory";
export type SliceChoice = "orbit" | "perp";
export type CameraGuide = "transverse" | "top" | "side" | "nose";
export type MetricSketch = "off" | "alcubierre" | "natario";

export type SheetState = {
  sheet: InstrumentSheet;
  slice: SliceChoice;
  metric: MetricSketch;
  nonce: number;
  camera: CameraGuide | null;
};

let state: SheetState = { sheet: "journey", slice: "orbit", metric: "off", nonce: 0, camera: null };
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((fn) => fn());
}

export function getSheetView(): SheetState {
  return state;
}

export function setSheetView(partial: Partial<Omit<SheetState, "nonce" | "camera">>) {
  state = { ...state, ...partial };
  emit();
}

/** Snap the camera once. Does not change engine.params.viewpoint and does not resample a field. */
export function look(camera: CameraGuide) {
  state = { ...state, camera, nonce: state.nonce + 1 };
  emit();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useSheetView(): SheetState {
  return useSyncExternalStore(subscribe, getSheetView, getSheetView);
}
