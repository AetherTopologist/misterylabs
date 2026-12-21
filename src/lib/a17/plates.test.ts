import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { NASA_ARCHIVAL, NASA_SVS } from "./plates";

function sha(rel: string) {
  const path = fileURLToPath(new URL(rel, import.meta.url));
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

describe("NASA plates are the fetched bytes", () => {
  it("SVS 30613 hyperwall PNG matches the recorded hash and is the hosted file", () => {
    const got = sha("../../../public/observatory/nasa/blue_marble_apollo_17_19721207.png");
    expect(got).toBe(NASA_SVS.sha256);
    expect(NASA_SVS.width).toBe(3600);
    expect(NASA_SVS.height).toBe(3600);
  });

  it("Images Library derivative matches the recorded hash and is not the 3600 plate", () => {
    const got = sha("../../../public/observatory/nasa/as17-148-22727~orig.jpg");
    expect(got).toBe(NASA_ARCHIVAL.sha256);
    expect(NASA_ARCHIVAL.width).not.toBe(NASA_SVS.width);
    expect(NASA_ARCHIVAL.width).toBe(4579);
  });
});
