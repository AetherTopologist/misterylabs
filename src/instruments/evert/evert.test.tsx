import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen } from "@testing-library/react";
import { EXHIBITS } from "../../interactive-atlas/destinations";
import { EPISTEMIC } from "./epistemic";
import { Exhibit } from "./exhibit";
import { FOUNDATIONS } from "./foundations";
import { EVERT } from "./identity";
import { REFERENCES } from "./references";
import { ROADMAP } from "./roadmap";
import { STAGES } from "./stages";
import { exampleOmega, OPTICAL_REACH, runToy } from "./toy-metric";

describe("EVERT-R0 sealed module", () => {
  it("is a coming-soon record and not a ride", () => {
    expect(EVERT.slug).toBe("evert");
    expect(EVERT.status).toBe("sealed");
    expect(EVERT.development).toBe("coming-soon");
    expect(EVERT.ride).toBe(false);
    expect(EVERT.route).toBe("/observatory/evert");
    expect("evert" in EXHIBITS).toBe(false);
    expect(STAGES.every((stage) => stage.built === false)).toBe(true);
    expect(STAGES.map((stage) => stage.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    expect(ROADMAP.some((item) => item.when === "R0" && item.note.toLowerCase().includes("no ride"))).toBe(true);
  });

  it("keeps the epistemic layers apart and marks the planetary story as speculation", () => {
    expect(Object.keys(EPISTEMIC)).toEqual(["observation", "model", "interpretation", "speculation"]);
    const ligature = FOUNDATIONS.find((claim) => claim.id === "ligature");
    const vacuum = FOUNDATIONS.find((claim) => claim.id === "vacuum-hypothesis");
    const ccc = FOUNDATIONS.find((claim) => claim.id === "ccc");
    const ctc = FOUNDATIONS.find((claim) => claim.id === "ctc");
    expect(ligature?.epistemic).toBe("speculation");
    expect(vacuum?.epistemic).toBe("speculation");
    expect(vacuum?.text).toContain("does not supply an established mechanism");
    expect(ccc?.epistemic).toBe("speculation");
    expect(ctc?.text).toContain("does not produce them");
    expect(FOUNDATIONS.find((claim) => claim.id === "photons")?.text).toContain("Massless does not mean nonexistent");
    expect(FOUNDATIONS.find((claim) => claim.id === "immersion")?.text).toContain("not relativistic time");
  });

  it("evaluates the toy integrals without pretending to model a planet", () => {
    expect(exampleOmega(0)).toBeGreaterThan(1);
    expect(exampleOmega(0.4)).toBeGreaterThan(1);
    expect(exampleOmega(1)).toBe(1);
    expect(exampleOmega(2)).toBe(1);
    const report = runToy((r) => exampleOmega(r), 1);
    expect(report.planetaryModel).toBe(false);
    expect(report.ride).toBe(false);
    expect(report.boundaryArealRadius).toBeCloseTo(1, 6);
    expect(report.properRadialDistance).toBeGreaterThan(1);
    expect(report.interiorVolume).toBeGreaterThan(report.euclideanVolume);
    expect(report.stressEnergy).toBe("not-evaluated");
    expect(report.energyConditions).toBe("not-evaluated");
    expect(report.curvature).toBe("not-evaluated");
    expect(report.nullCoordinateTrajectories).toContain("not-traced");
    expect(OPTICAL_REACH.connected).toBe(false);
    expect(OPTICAL_REACH.repository).toBe("xPRIMEray");
  });

  it("cites checked sources and does not vendor the film", () => {
    const ids = REFERENCES.map((item) => item.id);
    expect(ids).toEqual(
      expect.arrayContaining(["smale-1959", "outside-in", "levy-history", "coleman-1977", "penrose-conformal", "stefanov-uhlmann", "godel-1949"]),
    );
    expect(REFERENCES.find((item) => item.id === "smale-1959")?.citation).toContain("10.1090/S0002-9947-1959-0104227-9");
    expect(REFERENCES.find((item) => item.id === "coleman-1977")?.citation).toContain("10.1103/PhysRevD.15.2929");
    expect(REFERENCES.every((item) => item.reuse.toLowerCase().includes("not reproduced") || item.reuse.toLowerCase().includes("not embedded") || item.reuse.toLowerCase().includes("citation only"))).toBe(true);
    const note = readFileSync(resolve(process.cwd(), "src/instruments/evert/REFERENCES.md"), "utf8");
    expect(note).toContain("10.1090/S0002-9947-1959-0104227-9");
    expect(note).toContain("Not embedded");
    expect(note).toContain("not relativistic time");
  });

  it("renders a sealed page and no launch control", () => {
    render(<Exhibit />);
    expect(screen.getByRole("status").textContent).toMatch(/SEALED/i);
    expect(screen.getByRole("heading", { name: "EVERT" })).toBeTruthy();
    expect(screen.getByText(/GET INSIDe\./)).toBeTruthy();
    const buttons = screen.queryAllByRole("button");
    expect(buttons).toHaveLength(0);
    expect(screen.queryByRole("link", { name: /enter|launch|start/i })).toBeNull();
  });

  it("is routed, and the atlas scene keeps the gate procedural", () => {
    const app = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf8");
    const scene = readFileSync(resolve(process.cwd(), "src/interactive-atlas/scene.ts"), "utf8");
    expect(app).toContain('path="/observatory/evert"');
    expect(scene).toContain("buildConformalGate");
    expect(scene).toContain("buildPenrose");
    expect(scene).toContain("seatPauli(reg.discY ?? DOME_FLOOR_Y)");
  });
});
