import { trace } from "./kernel";
import { HALF_FOV, PRESETS, filmCfg } from "./presets";
import { castFilm, lessonNumbers } from "./view";

describe("flat moon presentation", () => {
  it("maps the central quarter of the plate onto half the sphere", () => {
    const lesson = lessonNumbers(0.5);
    expect(lesson.disk).toBeCloseTo(0.25, 8);
    expect(lesson.sphere).toBeCloseTo(0.5, 8);
    expect(lesson.theta).toBeCloseTo(Math.PI / 2, 8);
    expect(lessonNumbers(0).disk).toBe(0);
    expect(lessonNumbers(1).sphere).toBeCloseTo(1, 8);
  });

  it("stores the detector pixel that the same ray actually hits", () => {
    const cfg = filmCfg({ ...PRESETS.conventional, curvature: 0 }, 4, 16, 0.05);
    const film = castFilm(cfg, 5, HALF_FOV);
    const index = 2 * film.n + 3;
    const pixel = film.pixels[index];
    const j = Math.floor(index / film.n);
    const i = index % film.n;
    const sy = 1 - ((j + 0.5) / film.n) * 2;
    const sx = ((i + 0.5) / film.n) * 2 - 1;
    const tanH = Math.tan(HALF_FOV);
    const phi = Math.atan2(sx * tanH, sy * tanH);
    const hit = trace(cfg, pixel.beta, phi);
    expect(hit.kind).toBe(pixel.kind);
    expect(hit.x).toBeCloseTo(pixel.x, 8);
    expect(hit.path).toBeCloseTo(pixel.path, 8);
    if (hit.kind === "sphere" || hit.kind === "patch") expect(Math.hypot(hit.x, hit.y, hit.z)).toBeCloseTo(1, 5);
  });
});
