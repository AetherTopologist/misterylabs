/** Display formatting only. No physical derivation. */
export function fmt(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const a = Math.abs(value);
  if (a !== 0 && (a < 1e-3 || a >= 1e5)) return value.toExponential(3);
  const digits = a >= 100 ? 1 : a >= 10 ? 2 : 4;
  return value.toPrecision(digits);
}
