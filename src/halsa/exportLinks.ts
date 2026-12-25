// https://help.healthyapps.dev/en/health-auto-export/automations/deep-link/
// The key follows along, so the owner has nothing to paste. The phone opens the link itself and never
// sends it over the network, and the key can deliver values but not read them.

/** One automation for each kind of data, which is how the export app works. */
export const EXPORTS = {
  metrics: { button: "1. Koppla alla hälsomått", name: "Hälsa · Min dag", type: "healthMetrics", settings: ["aggregatedata=true", "interval=days", "aggregatesleep=true"] },
  sleep: { button: "Koppla enbart sömn", name: "Hälsa · Sömn", type: "healthMetrics", settings: ["metrics=Sleep%20Analysis", "aggregatedata=true", "interval=days", "aggregatesleep=true"] },
  workouts: { button: "2. Koppla träningspass", name: "Hälsa · Träningspass", type: "workouts", settings: ["includeroutes=false", "includeworkoutmetadata=false"] },
  mood: { button: "3. Koppla sinnestillstånd", name: "Hälsa · Sinnestillstånd", type: "stateOfMind", settings: [] },
  heart: { button: "4. Koppla pulsvarningar", name: "Hälsa · Pulsvarningar", type: "heartRateNotification", settings: [] },
} as const;
export type ExportKind = keyof typeof EXPORTS;
/** Opens the export app without changing anything in it. */
export const EXPORT_APP = "com.HealthExport://";

export function exportLink(endpoint: string, kind: ExportKind, key: string) {
  let url: URL;
  try { url = new URL(endpoint); } catch { return undefined; }
  if (url.protocol !== "https:" || url.search || url.hash || url.username || url.password || !/^hk_[0-9a-f]{64}$/.test(key)) return undefined;
  const { name, type, settings } = EXPORTS[kind];
  // Leave the working full feed intact. A separate sleep feed requests just one metric.
  return `${EXPORT_APP}automation?${[
    `url=${encodeURIComponent(url.href)}`, `name=${encodeURIComponent(name)}`,
    `headers=Authorization,${encodeURIComponent(`Bearer ${key}`)}`, "enabled=true", `datatype=${type}`, "format=json", "exportversion=v2", "period=none",
    ...settings, ...(kind === "sleep" ? ["syncinterval=minutes", "syncquantity=30"] : ["syncinterval=hours", "syncquantity=1"]), "notifyonupdate=false", "notifywhenrun=false",
  ].join("&")}`;
}
