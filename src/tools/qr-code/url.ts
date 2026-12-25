/**
 * A web address as a person types it. "example.com/menu" gets https:// in front, and other kinds of
 * link (mailto:, whatsapp://) stay as they are. Null when it isn't one, or only the start of one.
 */
export function readUrl(typed: string): URL | null {
  const address = typed.trim();
  // "example.com:8080" looks like a kind of link called "example.com".
  const hasPort = /^(localhost|[^/:@]*\.[^/:@]*):\d+([/?#]|$)/i.test(address);
  const hasScheme = /^[a-z][a-z\d+.-]*:/i.test(address) && !hasPort;
  let url: URL;
  try {
    url = new URL(hasScheme ? address : `https://${address}`);
  } catch {
    return null;
  }
  if (!/^https?:$/.test(url.protocol)) return url;
  const { hostname: host } = url;
  const isWhole = /^[^.]+(\.[^.]+)+$/.test(host) || host === 'localhost' || host.startsWith('[');
  return isWhole ? url : null;
}
