/**
 * The hub's HTML is built once, showing the first calculator. A link to another one
 * (/calculators/?tool=<slug>) would show the first until the page's JavaScript runs and swaps it.
 * This inline script runs before that: it marks <html> with `data-hub-pending`, which globals.css
 * uses to keep the workspace hidden (with a timed fallback) until the hub shows the right one and
 * clears the mark. Slugs go in as JSON, with `<` escaped so they can't end the script element.
 */
export function hubPendingScript(slugs: readonly string[]): string {
  const known = JSON.stringify(slugs).replace(/</g, '\\u003c');
  return `try{var k=${known},t=new URLSearchParams(location.search).get('tool');if(t&&t!==k[0]&&k.indexOf(t)>0)document.documentElement.dataset.hubPending=''}catch(e){}`;
}
