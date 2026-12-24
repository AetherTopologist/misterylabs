import { vi } from "vitest";

vi.mock("@/components/observatory/Instrument", () => ({
  Instrument: ({ returnTo }: { returnTo?: string | null }) => <div>x-trinsic {returnTo ?? "direct"}</div>,
}));

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import Apollo17Page from "./Apollo17";

function renderAt(search: string) {
  return render(
    <MemoryRouter initialEntries={[`/observatory/apollo17${search}`]}>
      <Routes>
        <Route path="/observatory/apollo17" element={<Apollo17Page />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("X-trinsic return to the atlas", () => {
  it("offers the walkable world only when the visitor came from it", () => {
    renderAt("?from=interactive-atlas");
    expect(screen.getByText("x-trinsic /atlas/interactive?resume=1")).toBeInTheDocument();
  });

  it("does not add that link to a direct visit", () => {
    renderAt("");
    expect(screen.getByText("x-trinsic direct")).toBeInTheDocument();
    expect(screen.queryByText(/resume=1/)).not.toBeInTheDocument();
  });
});
