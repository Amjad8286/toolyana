/** Copies text; false when the browser refuses (an old browser, or a page without HTTPS). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Older browsers: a hidden text area and the copy command.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.append(area);
    area.select();
    let copied = false;
    try {
      copied = document.execCommand('copy');
    } catch {
      copied = false;
    }
    area.remove();
    return copied;
  }
}

/**
 * Prints one calculator: its closed details open (so "How we worked this out" prints too), and
 * the print styles in globals.css leave out everything but `root`. All is put back afterwards.
 */
export function printCalculator(root: HTMLElement | null): void {
  if (!root) {
    window.print();
    return;
  }
  const closed = [...root.querySelectorAll('details:not([open])')];
  for (const details of closed) details.setAttribute('open', '');
  root.setAttribute('data-printing', '');
  document.documentElement.classList.add('printing-calculator');
  const restore = () => {
    window.removeEventListener('afterprint', restore);
    for (const details of closed) details.removeAttribute('open');
    root.removeAttribute('data-printing');
    document.documentElement.classList.remove('printing-calculator');
  };
  window.addEventListener('afterprint', restore);
  window.print();
}
