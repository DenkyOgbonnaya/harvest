/** Money helpers. Internally everything is integer kobo (1 Naira = 100 kobo). */

export function nairaToKobo(naira: number): bigint {
  // round to nearest kobo to avoid float dust
  return BigInt(Math.round(naira * 100));
}

export function koboToNaira(kobo: bigint): number {
  return Number(kobo) / 100;
}

/** Format kobo as a human Naira string, e.g. 1234567n -> "₦12,345.67". */
export function formatNaira(kobo: bigint): string {
  const negative = kobo < 0n;
  const abs = negative ? -kobo : kobo;
  const whole = abs / 100n;
  const fraction = abs % 100n;
  const wholeStr = whole.toLocaleString('en-US');
  const fractionStr = fraction.toString().padStart(2, '0');
  return `${negative ? '-' : ''}₦${wholeStr}.${fractionStr}`;
}
