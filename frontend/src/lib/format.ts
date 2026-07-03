/** Format integer kobo as Naira, e.g. 5000000 -> "₦50,000.00". */
export function formatNaira(kobo: number): string {
  const negative = kobo < 0;
  const abs = Math.abs(kobo);
  const naira = Math.floor(abs / 100);
  const cents = abs % 100;
  return `${negative ? "-" : ""}₦${naira.toLocaleString("en-US")}.${String(
    cents,
  ).padStart(2, "0")}`;
}

/** weightUnits are kg x100 in the demo. */
export function formatWeight(units: number): string {
  return `${(units / 100).toLocaleString("en-US")} kg`;
}
