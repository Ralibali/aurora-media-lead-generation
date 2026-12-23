// https://help.healthyapps.dev/en/health-auto-export/automations/deep-link/
// The key follows along, so the owner has nothing to paste. The phone opens the link itself and never
// sends it over the network, and the key can deliver values but not read them.
export const metricNames = ["Step Count", "Active Energy", "Apple Exercise Time", "Walking + Running Distance", "Resting Heart Rate", "Weight & Body Mass", "Sleep Analysis", "Dietary Water"];
export function exportLink(endpoint: string, workouts: boolean, key: string) {
  let url: URL;
  try { url = new URL(endpoint); } catch { return undefined; }
  if (url.protocol !== "https:" || url.search || url.hash || url.username || url.password || !/^hk_[0-9a-f]{64}$/.test(key)) return undefined;
  const settings = [
    `url=${encodeURIComponent(url.href)}`, `name=${encodeURIComponent(workouts ? "Hälsa · Träningspass" : "Hälsa · Min dag")}`,
    `headers=Authorization,${encodeURIComponent(`Bearer ${key}`)}`, "enabled=true", `datatype=${workouts ? "workouts" : "healthMetrics"}`, "format=json", "exportversion=v2", "period=none",
    ...(workouts ? ["includeroutes=false", "includeworkoutmetadata=false"] :
      [`metrics=${metricNames.map(encodeURIComponent).join(",")}`, "aggregatedata=true", "interval=days", "aggregatesleep=true"]),
    "syncinterval=hours", "syncquantity=1", "notifyonupdate=false", "notifywhenrun=false",
  ];
  return `com.HealthExport://automation?${settings.join("&")}`;
}
