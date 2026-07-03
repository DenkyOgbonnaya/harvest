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

/** weightUnits are stored as kg × 100. */
export function formatWeight(units: number): string {
  return `${(units / 100).toLocaleString("en-US")} kg`;
}

const UNIT_LABEL: Record<string, string> = {
  KG: "kg",
  BAGS: "bags",
  CRATES: "crates",
  TONS: "tons",
};

/** Produce quantities are stored x100 (two decimals) alongside a unit. */
export function formatQuantity(quantityScaled: number, unit: string): string {
  const value = quantityScaled / 100;
  const label = UNIT_LABEL[unit] ?? unit.toLowerCase();
  return `${value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} ${label}`;
}

/** Format an actual (already-unscaled) quantity number with its unit. */
export function formatUnit(value: number, unit: string): string {
  const label = UNIT_LABEL[unit] ?? unit.toLowerCase();
  return `${value.toLocaleString("en-US", {
    maximumFractionDigits: 2,
  })} ${label}`;
}
