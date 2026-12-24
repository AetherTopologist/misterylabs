import { vi } from "vitest";

vi.mock("@/components/observatory/FingerLakes", () => ({
  FingerLakes: ({ returnTo }: { returnTo?: string | null }) => <div>finger-lakes {returnTo ?? "direct"}</div>,
}));

import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import FingerLakesPage from "./FingerLakes";

function renderAt(search: string) {
  return render(
    <MemoryRouter initialEntries={[`/observatory/finger-lakes${search}`]}>
      <Routes>
        <Route path="/observatory/finger-lakes" element={<FingerLakesPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Finger Lakes return", () => {
  it("returns to the atlas only when the visitor came from the court", () => {
    renderAt("?from=interactive-atlas");
    expect(screen.getByText("finger-lakes /atlas/interactive?resume=1")).toBeInTheDocument();
  });

  it("does not add that link to a direct visit", () => {
    renderAt("");
    expect(screen.getByText("finger-lakes direct")).toBeInTheDocument();
  });
});
