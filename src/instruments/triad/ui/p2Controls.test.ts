import { engine } from "../sim/engine";
import { experimentRun, useExperimentRun } from "../sim/experimentRun";
import { setExpanded } from "./expand";
import { rideStart, rideStop } from "./rideControl";

describe("P-2 transport", () => {
  afterEach(() => {
    experimentRun.restore();
    setExpanded(false);
  });

  it("stops by holding the clock and does not rewind", () => {
    expect(rideStart()).toBe("started");
    engine.step(1 / 60);
    experimentRun.afterStep();
    const held = engine.now();
    expect(held).toBeGreaterThan(0);
    expect(rideStop()).toBe("paused");
    expect(engine.now()).toBeCloseTo(held, 6);
    expect(engine.params.running).toBe(false);
  });

  it("opening and closing the expanded view does not touch the ride", () => {
    rideStart();
    engine.step(1 / 60);
    experimentRun.afterStep();
    const held = engine.now();
    setExpanded(true);
    setExpanded(false);
    expect(useExperimentRun.getState().status).toBe("running");
    expect(engine.params.running).toBe(true);
    expect(engine.now()).toBeCloseTo(held, 6);
  });
});
