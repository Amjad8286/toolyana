// Client-only: loaded by SearchHost with next/dynamic (it takes an onClose callback, so it is not a
// server-to-client entry point and carries no 'use client' of its own).
import { ArrowDown, ArrowUp, CornerDownLeft, Search, SearchX, X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ToolIcon } from '@/components/icons/ToolIcon';
import { ButtonLink } from '@/components/ui/Button';
import { cx } from '@/components/ui/cx';
import { Dialog } from '@/components/ui/Dialog';
import { IconButton } from '@/components/ui/IconButton';
import { Kbd } from '@/components/ui/Kbd';
import { EmptyState, ErrorState, Spinner } from '@/components/ui/States';
import { useRecent } from '@/lib/personal/store';
import { searchItems, type SearchItem } from '@/lib/search/logic';
import { loadSearchIndex } from './load-index';

type IndexState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; items: SearchItem[] };

interface Section {
  label: string;
  items: SearchItem[];
}

const RESULT_LIMIT = 12;
const SUGGESTION_LIMIT = 5;

/** Empty query: recent tools, then popular ones. Typing: matches grouped by kind. */
function buildSections(items: SearchItem[], query: string, recent: readonly string[]): Section[] {
  if (!query.trim()) {
    const tools = items.filter((i) => i.kind === 'tool');
    const bySlug = new Map(tools.map((t) => [t.id, t]));
    // Slugs of removed tools simply find nothing here.
    const recentTools = recent.flatMap((slug) => bySlug.get(slug) ?? []).slice(0, SUGGESTION_LIMIT);
    const shown = new Set(recentTools.map((t) => t.id));
    const popular = tools
      .filter((t) => !shown.has(t.id))
      .sort((a, b) => (b.popularity ?? 0) - (a.popularity ?? 0))
      .slice(0, SUGGESTION_LIMIT);
    return [
      { label: 'Recent', items: recentTools },
      { label: 'Popular tools', items: popular },
    ].filter((s) => s.items.length > 0);
  }
  const results = searchItems(items, query, RESULT_LIMIT);
  return [
    { label: 'Tools', items: results.filter((i) => i.kind === 'tool') },
    { label: 'Categories', items: results.filter((i) => i.kind === 'category') },
    { label: 'Guides', items: results.filter((i) => i.kind === 'post') },
  ].filter((s) => s.items.length > 0);
}

function subtitle(item: SearchItem) {
  if (item.kind === 'tool') return item.group;
  if (item.kind === 'category') return item.description;
  return 'Guide';
}

/**
 * The search dialog: a combobox input over a grouped listbox (focus stays in the input; the
 * active row is announced through aria-activedescendant).
 */
export function CommandPalette({
  initialQuery,
  onClose,
}: {
  initialQuery: string;
  onClose: () => void;
}) {
  const router = useRouter();
  const recent = useRecent();
  const [query, setQuery] = useState(initialQuery);
  const [active, setActive] = useState(0);
  const [index, setIndex] = useState<IndexState>({ status: 'loading' });
  const inputRef = useRef<HTMLInputElement>(null);
  const uid = useId();
  const titleId = `${uid}title`;
  const listId = `${uid}list`;
  const optionId = (i: number) => `${uid}option${i}`;

  useEffect(() => {
    let current = true;
    void loadSearchIndex().then((items) => {
      if (current) setIndex(items ? { status: 'ready', items } : { status: 'error' });
    });
    return () => {
      current = false;
    };
  }, []);

  const sections = useMemo(
    () => (index.status === 'ready' ? buildSections(index.items, query, recent) : []),
    [index, query, recent],
  );
  const options = sections.flatMap((s) => s.items);
  const activeIndex = options.length > 0 ? Math.min(active, options.length - 1) : -1;
  const activeId = activeIndex >= 0 ? optionId(activeIndex) : undefined;

  useEffect(() => {
    if (activeId) document.getElementById(activeId)?.scrollIntoView({ block: 'nearest' });
  }, [activeId]);

  // Close through the <dialog> itself so the browser returns focus to the opener; its close
  // event then reports back through onClose.
  const closePalette = () => inputRef.current?.closest('dialog')?.close();

  const go = (item: SearchItem, newTab: boolean) => {
    if (newTab) {
      window.open(item.href, '_blank', 'noopener');
      return;
    }
    closePalette();
    router.push(item.href);
  };

  const move = (to: number) => {
    if (options.length > 0) setActive((to + options.length) % options.length);
  };

  // Each group's first option index in the flat list (at most three groups).
  const groups = sections.map((s, k) => ({
    ...s,
    start: sections.slice(0, k).reduce((n, prev) => n + prev.items.length, 0),
  }));

  return (
    <Dialog open onClose={onClose} labelledBy={titleId} variant="palette">
      <h2 id={titleId} className="sr-only">
        Search Toolyana
      </h2>
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search aria-hidden="true" className="size-5 shrink-0 text-fg-subtle" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search tools, categories and guides"
          aria-expanded={options.length > 0}
          aria-controls={options.length > 0 ? listId : undefined}
          aria-activedescendant={activeId}
          aria-autocomplete="list"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder="Search tools, e.g. “resize image”"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActive(0);
          }}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault();
              move(activeIndex + (e.key === 'ArrowDown' ? 1 : -1));
            } else if ((e.key === 'Home' || e.key === 'End') && options.length > 0) {
              e.preventDefault();
              setActive(e.key === 'Home' ? 0 : options.length - 1);
            } else if (e.key === 'Enter') {
              const item = options[activeIndex];
              if (item) {
                e.preventDefault();
                go(item, e.metaKey || e.ctrlKey);
              }
            }
          }}
          className="h-14 min-w-0 flex-1 bg-transparent text-base text-fg outline-hidden placeholder:text-fg-subtle"
        />
        <Kbd className="pointer-coarse:hidden">Esc</Kbd>
        <span className="hidden pointer-coarse:contents">
          <IconButton label="Close search" size="sm" onClick={closePalette}>
            <X aria-hidden="true" />
          </IconButton>
        </span>
      </div>

      <p className="sr-only" aria-live="polite">
        {index.status === 'ready' && query.trim()
          ? `${options.length} ${options.length === 1 ? 'result' : 'results'}`
          : ''}
      </p>

      <div className="max-h-[min(60vh,30rem)] overflow-y-auto overscroll-contain">
        {index.status === 'loading' && (
          <div className="grid place-items-center py-12">
            <Spinner label="Loading search" />
          </div>
        )}

        {index.status === 'error' && (
          <div className="p-4">
            <ErrorState
              icon={<SearchX />}
              title="Search isn’t available right now"
              description="Check your connection and try again, or browse the full list of tools."
              actions={
                <ButtonLink href="/tools/" size="sm" onClick={closePalette}>
                  Browse all tools
                </ButtonLink>
              }
            />
          </div>
        )}

        {index.status === 'ready' && options.length === 0 && (
          <div className="p-4">
            <EmptyState
              icon={<SearchX />}
              title={`No results for “${query.trim()}”`}
              description="Try another word, or browse everything we have. Missing a tool? Tell us what you need."
              actions={
                <>
                  <ButtonLink href="/tools/" size="sm" onClick={closePalette}>
                    Browse all tools
                  </ButtonLink>
                  <ButtonLink href="/contact/" size="sm" variant="outline" onClick={closePalette}>
                    Request a tool
                  </ButtonLink>
                </>
              }
            />
          </div>
        )}

        {options.length > 0 && (
          <div id={listId} role="listbox" aria-label="Search results" className="p-2">
            {groups.map((group, g) => (
              <div
                key={group.label}
                role="group"
                aria-labelledby={`${uid}group${g}`}
                className="pb-1"
              >
                <div
                  id={`${uid}group${g}`}
                  role="presentation"
                  className="px-3 pt-2 pb-1 text-xs font-semibold text-fg-subtle"
                >
                  {group.label}
                </div>
                {group.items.map((item, j) => {
                  const i = group.start + j;
                  const isActive = i === activeIndex;
                  return (
                    <div
                      key={`${item.kind}:${item.id}`}
                      id={optionId(i)}
                      role="option"
                      aria-selected={isActive}
                      aria-labelledby={`${optionId(i)}t`}
                      aria-describedby={`${optionId(i)}d`}
                      onMouseMove={() => {
                        if (!isActive) setActive(i);
                      }}
                      onClick={(e) => go(item, e.metaKey || e.ctrlKey)}
                      className={cx(
                        'flex cursor-pointer items-center gap-3 rounded-control px-3 py-2 pointer-coarse:py-2.5',
                        isActive && 'bg-surface-2',
                      )}
                    >
                      {item.icon ? (
                        <ToolIcon name={item.icon} size="sm" />
                      ) : (
                        <span className="size-8 shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p id={`${optionId(i)}t`} className="truncate text-sm font-medium text-fg">
                          {item.title}
                        </p>
                        <p id={`${optionId(i)}d`} className="truncate text-xs text-fg-subtle">
                          {subtitle(item)}
                        </p>
                      </div>
                      <CornerDownLeft
                        aria-hidden="true"
                        className={cx('size-4 shrink-0 text-fg-subtle', !isActive && 'invisible')}
                      />
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}
      </div>

      <div
        aria-hidden="true"
        className="hidden items-center gap-4 border-t border-line px-4 py-2.5 text-xs text-fg-subtle sm:flex pointer-coarse:hidden"
      >
        <span className="flex items-center gap-1">
          <Kbd>
            <ArrowUp className="size-3" />
          </Kbd>
          <Kbd>
            <ArrowDown className="size-3" />
          </Kbd>
          to move
        </span>
        <span className="flex items-center gap-1">
          <Kbd>
            <CornerDownLeft className="size-3" />
          </Kbd>
          to open
        </span>
        <span className="flex items-center gap-1">
          <Kbd>Esc</Kbd>
          to close
        </span>
      </div>
    </Dialog>
  );
}
