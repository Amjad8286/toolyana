import { useEffect, useRef, type ReactNode } from 'react';

/**
 * The bar with the main button that stays at the bottom of small screens. It tells the page how
 * tall it is, so that scrolling to a focused control leaves room for all of it (globals.css).
 */
export function StickyActions({ children }: { children: ReactNode }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = bar.current!;
    const { style } = document.documentElement;
    const observer = new ResizeObserver(() =>
      style.setProperty('--sticky-actions', `${element.offsetHeight}px`),
    );
    observer.observe(element);
    return () => {
      observer.disconnect();
      style.removeProperty('--sticky-actions');
    };
  }, []);
  return (
    <div
      ref={bar}
      data-sticky-actions
      className="sticky bottom-0 z-10 -mx-4 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:hidden"
    >
      {children}
    </div>
  );
}
