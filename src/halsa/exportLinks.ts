// https://help.healthyapps.dev/en/health-auto-export/automations/deep-link/
// The secret must never enter a URL, referrer, analytics event or browser history.
export const metricNames = ["Step Count", "Active Energy", "Apple Exercise Time", "Walking + Running Distance", "Resting Heart Rate", "Weight & Body Mass", "Sleep Analysis", "Dietary Water"];
export function exportLink(endpoint: string, workouts: boolean) {
  let url: URL;
  try { url = new URL(endpoint); } catch { return undefined; }
  if (url.protocol !== "https:" || url.search || url.hash || url.username || url.password) return undefined;
  const settings = [
    `url=${encodeURIComponent(url.href)}`, `name=${encodeURIComponent(workouts ? "Hälsa · Träningspass" : "Hälsa · Min dag")}`,
    "enabled=false", `datatype=${workouts ? "workouts" : "healthMetrics"}`, "format=json", "exportversion=v2", "period=none",
    ...(workouts ? ["includeroutes=false", "includeworkoutmetadata=false"] :
      [`metrics=${metricNames.map(encodeURIComponent).join(",")}`, "aggregatedata=true", "interval=days", "aggregatesleep=true"]),
    "syncinterval=hours", "syncquantity=1", "notifyonupdate=false", "notifywhenrun=false",
  ];
  return `com.HealthExport://automation?${settings.join("&")}`;
}
