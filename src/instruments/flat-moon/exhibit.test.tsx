import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAVE_KEY } from "@/interactive-atlas/npc/persist";
import { Exhibit } from "./exhibit";

describe("flat moon exhibit", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("requestAnimationFrame", () => 1);
    vi.stubGlobal("cancelAnimationFrame", () => {});
    vi.stubGlobal("fetch", () => new Promise(() => {}));
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("discovers the instrument without granting the survey, including the unwrapping", () => {
    render(<Exhibit />);
    const opened = JSON.parse(localStorage.getItem(SAVE_KEY) || "{}");
    expect(opened.milestones.flatMoonDiscovered).toBe(true);
    expect(opened.milestones.distanceSurveyCompleted).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "The Great Unwrapping" }));
    expect(screen.getByRole("button", { name: "Unwrapping…" })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(SAVE_KEY) || "{}").milestones.distanceSurveyCompleted).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Conventional" }));
    expect((screen.getByLabelText("Optical curvature") as HTMLInputElement).value).toBe("0");
    fireEvent.click(screen.getByRole("button", { name: "Research" }));
    expect((screen.getByLabelText("Optical curvature") as HTMLInputElement).value).toBe("0");
    expect(screen.getByRole("button", { name: "Execute Order 50" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ride" }));
    expect((screen.getByLabelText("Observer distance") as HTMLInputElement).value).toBe("4");
    expect(JSON.parse(localStorage.getItem(SAVE_KEY) || "{}").milestones.distanceSurveyCompleted).toBe(false);
  });
});
