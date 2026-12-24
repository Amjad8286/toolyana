/**
 * The link "Copy link" copies: the page with the inputs in its hash, which browsers never send to
 * a server. In the hub, `?tool=` names the calculator to open (only the slug goes in the query
 * string); any other query string is dropped.
 */
export function buildShareUrl(href: string, slug: string, hash: string): string {
  const url = new URL(href);
  url.search = url.pathname.startsWith('/calculators') ? `?tool=${slug}` : '';
  url.hash = hash;
  return url.toString();
}
