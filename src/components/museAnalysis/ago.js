// "just now", "12 minutes ago", "3 hours ago", "4 days ago".
export function ago(iso, now = Date.now()) {
  const minutes = Math.floor((now - Date.parse(iso || "")) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  return `${Math.floor(hours / 24)} days ago`;
}
