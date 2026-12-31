import NumberFlow from "@number-flow/react";

/** Rolls to the new value when it changes. The library stands still for reduced motion. */
export function Figure({ value }: { value: number | null | undefined }) {
  return value === null || value === undefined ? <>–</> : <NumberFlow value={value} locales="sv-SE" />;
}
export function Kronor({ ore }: { ore: number }) {
  return <NumberFlow value={Math.round(ore / 100)} locales="sv-SE" format={{ style: "currency", currency: "SEK", maximumFractionDigits: 0 }} />;
}
