/** Parses typed numbers such as "65,5" or "65.5". Empty or invalid text is NaN. */
export function parseDecimalInput(raw: string): number {
  const cleaned = raw.trim().replace(",", ".");
  return cleaned === "" ? Number.NaN : Number(cleaned);
}

/** Formats with Indonesian separators, for example 2197.5 becomes "2.197,5". */
export function formatNumber(value: number, maxDecimals = 0): string {
  const [whole, fraction = ""] = Math.abs(value).toFixed(maxDecimals).split(".");
  const decimals = fraction.replace(/0+$/, "");
  const grouped = whole.replace(/\B(?=(\d{3})+$)/g, ".");
  const text = decimals ? `${grouped},${decimals}` : grouped;
  return value < 0 && /[1-9]/.test(text) ? `-${text}` : text;
}

/** One decimal is always shown, for weights such as "66,0". */
export function formatWeight(value: number): string {
  return value.toFixed(1).replace(".", ",");
}

/** One decimal at most and no thousands separator, ready for a text input. */
export function formatDecimal(value: number): string {
  return String(Math.round(value * 10) / 10).replace(".", ",");
}
