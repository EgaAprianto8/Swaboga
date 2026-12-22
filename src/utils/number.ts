/** Parses typed numbers such as "65,5" or "65.5". Empty or invalid text is NaN. */
export function parseDecimalInput(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  return cleaned === "" ? Number.NaN : Number(cleaned);
}
