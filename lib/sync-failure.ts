const NETWORK_FAILURE_PATTERNS = [
  "failed to fetch",
  "fetch failed",
  "load failed",
  "networkerror",
  "network request failed",
  "network error",
  "err_internet_disconnected",
  "err_network",
  "err_connection",
  "err_name_not_resolved",
  "err_timed_out",
  "err_aborted",
  "timed out",
  "timeout",
  "aborted",
  "offline",
]

/** True when a sync failure looks like a transport/offline problem, not a server rejection. */
export function isNetworkFailureReason(reason: string) {
  const text = (reason || "").toLowerCase()
  if (!text) return false
  return NETWORK_FAILURE_PATTERNS.some((pattern) => text.includes(pattern))
}
