# Toolyana Platform Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild every Toolyana page on a token-based design system with light/dark themes, scalable navigation and search, favourites and recent tools, and a switched-off accounts foundation, without changing URLs, SEO plumbing, ad slots or tool results.

**Architecture:** Semantic CSS variables in `globals.css` exposed through Tailwind v4 `@theme inline`; server components by default with small client islands (theme, search palette, menus, favourites, directory filter). Tool page copy moves into each tool's folder (`meta.ts`) and is aggregated by `src/data/tools.ts`; client components only ever receive lightweight `ToolIndexItem`s or fetch `/search-index.json`.

**Tech Stack:** Next.js 16 App Router (static export), React 19, TypeScript strict, Tailwind CSS v4, Vitest 5, lucide-react (new), next/font (Inter + Plus Jakarta Sans).

**Spec:** `docs/superpowers/specs/2026-12-22-platform-redesign-design.md`

## Global Constraints

- Static export only (`output: 'export'`): no API routes, server actions, middleware, cookies or `dynamicParams: true`. Route handlers only as `GET` with `export const dynamic = 'force-static'`.
- Tools run 100% in the browser; nothing entered or saved is sent anywhere.
- Brand colours stay: indigo `#4F46E5`, amber spark `#FBBF24`, ink `#0F172A`; logo files come from `scripts/brand/` (`npm run brand`).
- AdSense markup only in `src/components/ads/AdSlot.tsx`; slot ids and positions unchanged: `tool-below-fold`, `tool-in-content`, `tool-sidebar` (min 600, `hidden lg:block`), `blog-after-article`.
- Every page: `pageMetadata()` for metadata, `<JsonLd>` for structured data; existing JSON-LD objects unchanged.
- URLs unchanged; SEO titles, descriptions, intros, how-to steps and FAQs copied verbatim.
- Tool calculation logic and its 14 existing tests untouched.
- Exactly one new dependency: `lucide-react`.
- Components use semantic tokens only (`bg-surface`, `text-fg-muted`, `border-line`, …): no raw hex, no `slate-*`/`white`/`amber-*`/`emerald-*`/`red-*` utilities. The `brand-*` scale is allowed only for logo-adjacent decoration.
- Client components never import `@/data/tools`, `@/data/posts`, `@/data/search-index` or any `meta.ts`.
- Accounts are off unless `NEXT_PUBLIC_ACCOUNTS_MODE=preview`; when off, the live site renders and loads no account UI.
- WCAG 2.2 AA contrast (values in spec §7.3), 2px `ring` focus outline with 2px offset, 44px touch targets on touch layouts, `prefers-reduced-motion` respected.
- Before every commit: `npm test && npm run lint && npm run typecheck && npm run build` all pass. Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- The owner's dev server runs on port 3000 from this folder; never stop it. Use it for browser checks; for preview-mode checks build with the env var and serve `out/` with `python3 -m http.server 3100 --directory out`, then rebuild without the env var.

## Review Focus

1. **Corrupted or blocked browser storage** (garbage JSON, non-arrays, Safari private mode throwing on access): favourites/recent fall back to empty, the page never crashes. Pinned in Task 4 (`parseSlugList` tests) and the store's try/catch.
2. **Stale slugs in storage** after a tool is renamed or removed: no broken cards or links. Pinned in Task 4 (`keepKnown` test); every consumer filters through the index.
3. **Messy search input** (capitals, accents, punctuation, `&`, extra spaces): still finds the tool. Pinned in Task 5 (`normalize`, "handles messy input").
4. **Invalid directory URL params** (`?category=nope&sort=foo&region=xx&fav=yes`): defaults, never an empty grid by mistake. Pinned in Task 7 (`parseDirectoryState` fallback test).
5. **Typing `/` inside a tool's input** must not open search: pinned in Task 5 (`isSearchShortcut` tests).

---

### Task 1: Tokens, fonts and theme foundation

**Files:**
- Modify: `package.json`, `package-lock.json` (add `lucide-react`)
- Modify: `src/app/globals.css`
- Modify: `src/app/layout.tsx`
- Create: `src/lib/theme.ts`
- Test: `src/lib/theme.test.ts`

**Interfaces:**
- Produces:
  - `type ThemePreference = 'light' | 'dark' | 'system'`, `type ResolvedTheme = 'light' | 'dark'`
  - `THEME_STORAGE_KEY = 'toolyana:theme'`
  - `parseThemePreference(raw: string | null): ThemePreference`
  - `resolveTheme(pref: ThemePreference, systemPrefersDark: boolean): ResolvedTheme`
  - `THEME_SCRIPT: string` (inline, pre-paint)
  - Tailwind colours: `canvas surface surface-2 surface-3 line line-strong fg fg-muted fg-subtle primary primary-hover on-primary accent accent-soft on-accent-soft spark spark-strong spark-soft on-spark-soft success-soft on-success-soft warning-soft on-warning-soft danger danger-soft on-danger-soft ring`; radii `rounded-card|control|tile`; shadows `shadow-card|lift|pop`; fonts `font-sans`, `font-display`; dark variant `dark:`; utility class `bg-grid` (hero grid motif); `.prose-tool` tokenised.

- [ ] **Step 1: Install the icon library**

Run: `npm install lucide-react@^1.95.0`
Expected: `package.json` dependencies gain `"lucide-react"`; no other dependency changes.

- [ ] **Step 2: Write the failing test** `src/lib/theme.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { parseThemePreference, resolveTheme } from './theme';

describe('parseThemePreference', () => {
  it('accepts the three stored values', () => {
    expect(parseThemePreference('light')).toBe('light');
    expect(parseThemePreference('dark')).toBe('dark');
    expect(parseThemePreference('system')).toBe('system');
  });
  it('treats missing or unknown values as system', () => {
    expect(parseThemePreference(null)).toBe('system');
    expect(parseThemePreference('blue')).toBe('system');
  });
});

describe('resolveTheme', () => {
  it('uses an explicit choice', () => {
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });
  it('follows the system when set to system', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run src/lib/theme.test.ts`
Expected: FAIL, cannot resolve `./theme`.

- [ ] **Step 4: Implement `src/lib/theme.ts`**

`THEME_SCRIPT` is a self-invoking string that, inside try/catch, reads `localStorage['toolyana:theme']`, resolves dark when the value is `dark` or (not `light` and `matchMedia('(prefers-color-scheme: dark)').matches`), then sets `document.documentElement.classList.toggle('dark', isDark)` and `style.colorScheme`.

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run src/lib/theme.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 6: Rewrite `src/app/globals.css`**

Order: `@import 'tailwindcss';` → `@custom-variant dark (&:where(.dark, .dark *));` → `@theme` (brand scale 50–950 = Tailwind indigo values; `--font-sans: var(--font-inter), ui-sans-serif, system-ui, sans-serif`; `--font-display: var(--font-jakarta), var(--font-inter), ui-sans-serif, sans-serif`; `--radius-card: 1.125rem; --radius-control: 0.625rem; --radius-tile: 0.75rem`) → `:root` and `.dark` variable blocks with the spec §7.3 values (soft dark tints as `rgb(99 102 241 / 0.16)` etc.; shadow variables set to `none` in `.dark`) → `@theme inline` mapping every `--color-*`/`--shadow-*` to those variables → `@layer base` (html canvas/fg, `:focus-visible { outline: 2px solid var(--ring); outline-offset: 2px }`, headings `font-display`, `html:has(dialog[open]) { overflow: hidden }`, reduced-motion reset) → `@layer components` (`.prose-tool` with tokens, including `a`, `strong`, `blockquote`, `code`, `table`, `th` on `surface-2`; `.bg-grid` 32px lines at 6% accent, radially masked). Remove the global `a { color }` rule; links get colour from components or `.prose-tool a`.

- [ ] **Step 7: Update `src/app/layout.tsx`**

Load `Plus_Jakarta_Sans({ subsets: ['latin'], display: 'swap', variable: '--font-jakarta' })` next to Inter; `<html lang="en" className={…both variables} suppressHydrationWarning>`; `<head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>`; `viewport.themeColor = [{ media: '(prefers-color-scheme: light)', color: '#ffffff' }, { media: '(prefers-color-scheme: dark)', color: '#0f172a' }]`; body `bg-canvas text-fg font-sans antialiased`. Header/footer stay for now.

- [ ] **Step 8: Verify in the browser**

Open `http://localhost:3000/` (owner's dev server). In the console run `localStorage.setItem('toolyana:theme','dark'); location.reload()`.
Expected: page background `#020617` before first paint (no white flash), no hydration warning in the console. Reset with `localStorage.removeItem('toolyana:theme')`.

- [ ] **Step 9: Gates and commit**

Run: `npm test && npm run lint && npm run typecheck && npm run build`
Expected: all pass.
Commit: `git commit -m "Add design tokens, fonts and theme foundation"` (with the files above).

### Task 2: UI primitives, icon registry and dark logo

**Files:**
- Create: `src/components/ui/cx.ts`, `Button.tsx`, `IconButton.tsx`, `Badge.tsx`, `Card.tsx`, `Container.tsx`, `SectionHeader.tsx`, `PageHeader.tsx`, `Alert.tsx`, `States.tsx`, `Kbd.tsx`, `Accordion.tsx`, `Dialog.tsx`, `usePathOpen.ts`
- Modify: `src/components/ui/fields.tsx`
- Create: `src/components/icons/registry.ts`, `src/components/icons/ToolIcon.tsx`
- Modify: `scripts/brand/build.mjs`; generated `public/brand/toolyana-logo-dark.svg`
- Create: `src/components/layout/Logo.tsx`

**Interfaces:**
- Produces:
  - `cx(...parts: Array<string | false | null | undefined>): string`
  - `buttonClasses(o?: { variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg'; block?: boolean }): string`; `Button` (all `<button>` props + those options); `ButtonLink` (`next/link` props + those options)
  - `IconButton({ label: string; size?: 'sm' | 'md'; …button props })` → `aria-label={label}`, 40px (44px under `pointer: coarse`)
  - `Badge({ tone?: 'neutral' | 'accent' | 'new' | 'success' | 'warning' | 'pro'; icon?: ReactNode; children })`
  - `Card({ as?: 'div' | 'article' | 'section' | 'li'; interactive?: boolean; className?; children })`
  - `Container({ as?; size?: 'default' | 'prose'; className?; children })` (`max-w-7xl` / `max-w-3xl`, gutters `px-4 sm:px-6 lg:px-8`)
  - `SectionHeader({ title: string; description?: string; action?: ReactNode; id?: string })` (renders `h2`)
  - `PageHeader({ eyebrow?: string; title: string; description?: ReactNode; icon?: ReactNode; meta?: ReactNode; actions?: ReactNode })` (renders the page `h1`)
  - `Alert({ tone?: 'info' | 'success' | 'warning' | 'danger'; title?: string; children })` (`role="status"` for success/info, none otherwise)
  - `EmptyState({ icon?: ReactNode; title: string; description?: ReactNode; actions?: ReactNode })`, `ErrorState(same)`, `Skeleton({ className })`, `Spinner({ label: string })`
  - `Kbd({ children })`
  - `AccordionItem({ question: string; children; defaultOpen?: boolean })` (`<details>` + `<summary>`, chevron rotates on `[open]`)
  - `Dialog({ open: boolean; onClose(): void; labelledBy: string; variant: 'center' | 'palette' | 'sheet'; className?; children })` (client; native `<dialog>`, `showModal()`/`close()`, `cancel`/`close` → `onClose`, backdrop click closes)
  - `usePathOpen(): { open: boolean; setOpen(v: boolean): void }` (client; open state remembered per pathname so route changes close it)
  - `fields.tsx` keeps every export (`NumberField`, `SelectField`, `Segmented`, `ResultRow`, `Panel`, `num`) with tokens; adds `ResultHero({ label: string; value: ReactNode; caption?: ReactNode })`, `TextField`, `Checkbox({ id; label; checked; onChange })`, `Range({ id; label; value; min; max; onChange })`; `Segmented` gets roving `tabIndex` and ArrowLeft/ArrowRight/Home/End.
  - `ICONS` (`satisfies Record<string, LucideIcon>`), `type IconName = keyof typeof ICONS` with at least `calculator`, `image`, `file-text`, `hand-coins`, `indian-rupee`, `scaling`
  - `ToolIcon({ name: IconName; size?: 'sm' | 'md' | 'lg'; className? })` (tile `rounded-tile bg-accent-soft text-on-accent-soft`, 32/40/48px)
  - `Logo({ className? })` (home link; light `/brand/toolyana-logo.svg` with `dark:hidden`, dark `/brand/toolyana-logo-dark.svg` with `hidden dark:block`, `alt="Toolyana"` on one, `alt=""` on the other)

- [ ] **Step 1: Add the dark logo to the generator**

In `scripts/brand/build.mjs` add `toolyana-logo-dark.svg: logoSVG({ tiles: C.indigoLight, spark: C.spark, text: C.white })`, then run `npm run brand`.
Expected: "Wrote 11 files"; `git status` shows only the new `public/brand/toolyana-logo-dark.svg` and `build.mjs` (existing SVGs byte-identical).

- [ ] **Step 2: Implement the icon registry, `ToolIcon` and `Logo`**

Import Lucide icons by name (use the `…Icon` export for `Image` to avoid clashing with `next/image`).

- [ ] **Step 3: Implement the primitives listed in Interfaces**

Styles from tokens only; transitions `duration-150 motion-reduce:transition-none`; every interactive element shows the base focus ring.

- [ ] **Step 4: Token-ise `fields.tsx`**

Inputs: `rounded-control border-line-strong bg-surface text-fg`, focus `border-accent ring-2 ring-ring/30`; labels `text-fg`, hints `text-fg-subtle`.

- [ ] **Step 5: Gates and commit**

Run: `npm test && npm run lint && npm run typecheck && npm run build`
Expected: all pass (existing pages still render; the three tools still work in the browser at `/tools/image-resizer/`).
Commit: `git commit -m "Add UI primitives, icon registry and dark logo variant"`

### Task 3: Tool registry for hundreds of tools

**Files:**
- Create: `src/data/types.ts`, `src/data/regions.ts`
- Create: `src/tools/tips-overtime-deduction/meta.ts`, `src/tools/eighth-pay-commission/meta.ts`, `src/tools/image-resizer/meta.ts`
- Modify: `src/data/tools.ts`, `src/data/categories.ts`, `vitest.config.ts`
- Modify (emoji → `ToolIcon`): `src/components/ToolCard.tsx`, `src/app/page.tsx`, `src/app/tools/page.tsx`, `src/app/category/[cat]/page.tsx`, `src/app/blog/[slug]/page.tsx`
- Test: `src/data/registry.test.ts`

**Interfaces:**
- Consumes: `IconName` (Task 2).
- Produces (`src/data/types.ts`):
  - `type CategorySlug = 'finance' | 'image' | 'pdf'`; `type Region = 'US' | 'IN' | 'Global'`; `type ToolTier = 'free' | 'pro'`
  - `interface Faq { q: string; a: string }`
  - `interface Tool` = today's fields with `icon: IconName`, plus `added: string`, `keywords?: string[]`, `tier?: ToolTier`, `popularity?: number`
  - `interface Category { slug: CategorySlug; name: string; shortName: string; description: string; icon: IconName }`
  - `interface ToolIndexItem { slug: string; name: string; summary: string; category: CategorySlug; categoryName: string; icon: IconName; region: Region; keywords: string[]; tier: ToolTier; added: string; popularity: number; isNew: boolean }`
  - `interface CategorySummary { slug: CategorySlug; name: string; shortName: string; description: string; icon: IconName; count: number }`
- Produces (`src/data/regions.ts`): `REGIONS: { value: Region; label: string }[]` = US → "US", IN → "India", Global → "Global"; `regionLabel(r: Region): string`.
- Produces (`src/data/tools.ts`, keeps existing exports): `tools`, `getTool`, `toolsInCategory`, `relatedTools`, plus `NEW_TOOL_DAYS = 30`, `isNew(t: Pick<Tool, 'added'>, now?: Date): boolean` (new while `now < added 00:00 UTC + 30 days`), `toIndexItem(t: Tool, now?: Date): ToolIndexItem` (region defaults to `'Global'`, tier `'free'`, popularity `0`), `toolIndex(list?: readonly Tool[], now?: Date): ToolIndexItem[]`, `popularTools(limit = 6): Tool[]` (popularity desc, then `h1`), `liveCategories(): CategorySummary[]` (categories with ≥1 tool, registry order); re-exports `type { Tool, Faq }`.
- Category values: finance `shortName: 'Tax & salary'`, `icon: 'calculator'`; image `'Image'`, `'image'`; pdf `'PDF'`, `'file-text'`.
- Tool values (copy everything else verbatim from today's `tools.ts`): tips & overtime `icon: 'hand-coins'`, `popularity: 30`, `keywords: ['tips', 'overtime', 'obbba', 'one big beautiful bill', 'irs', 'deduction', 'federal tax', 'tax']`; 8th Pay `icon: 'indian-rupee'`, `popularity: 20`, `keywords: ['8th cpc', 'pay commission', 'salary', 'fitment factor', 'da', 'hra', 'arrears', 'central government', '7th cpc', 'pay matrix']`; image resizer `icon: 'scaling'`, `popularity: 10`, `keywords: ['resize', 'photo', 'picture', 'jpg', 'jpeg', 'png', 'webp', 'compress', 'convert', 'scale', 'pixels', 'kb']`; all `added: '2026-12-14'`.

- [ ] **Step 1: Add the `@` alias to Vitest**

`vitest.config.ts`: `resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } }`.

- [ ] **Step 2: Write the failing test** `src/data/registry.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { ICONS } from '@/components/icons/registry';
import { categories } from './categories';
import { isNew, liveCategories, popularTools, toolIndex, tools } from './tools';

const iso = /^\d{4}-\d{2}-\d{2}$/;

describe('tool registry', () => {
  it('has unique slugs', () => {
    expect(new Set(tools.map((t) => t.slug)).size).toBe(tools.length);
  });
  it('uses known categories and icons', () => {
    const cats = new Set(categories.map((c) => c.slug));
    for (const t of tools) {
      expect(cats.has(t.category)).toBe(true);
      expect(t.icon in ICONS).toBe(true);
    }
    for (const c of categories) expect(c.icon in ICONS).toBe(true);
  });
  it('has ISO review and launch dates', () => {
    for (const t of tools) {
      expect(t.updated).toMatch(iso);
      expect(t.added).toMatch(iso);
    }
  });
  it('gives every tool how-to steps and FAQs', () => {
    for (const t of tools) {
      expect(t.howTo.length).toBeGreaterThan(0);
      expect(t.faqs.length).toBeGreaterThan(0);
    }
  });
  it('lists only categories that have tools, with counts', () => {
    expect(liveCategories().map((c) => [c.slug, c.count])).toEqual([
      ['finance', 2],
      ['image', 1],
    ]);
  });
  it('orders popular tools by popularity', () => {
    expect(popularTools().map((t) => t.slug)).toEqual([
      'no-tax-on-tips-overtime-calculator',
      '8th-pay-commission-salary-calculator',
      'image-resizer',
    ]);
  });
  it('marks tools as new for 30 days after launch', () => {
    expect(isNew({ added: '2026-12-14' }, new Date('2027-01-12T12:00:00Z'))).toBe(true);
    expect(isNew({ added: '2026-12-14' }, new Date('2027-01-13T00:00:00Z'))).toBe(false);
  });
  it('builds a lightweight index with defaults', () => {
    const item = toolIndex(tools, new Date('2027-06-01T00:00:00Z')).find((i) => i.slug === 'image-resizer');
    expect(item).toMatchObject({ name: 'Free Online Image Resizer', categoryName: 'Image Tools', region: 'Global', tier: 'free', isNew: false });
  });
});
```

- [ ] **Step 3: Run it to verify it fails**

Run: `npx vitest run src/data/registry.test.ts`
Expected: FAIL (missing exports / `added` undefined).

- [ ] **Step 4: Move types and copy into `types.ts`, `regions.ts` and the three `meta.ts` files; rebuild `tools.ts` as the aggregator**

Each `meta.ts`: `const meta = { … } satisfies Tool; export default meta;` (type-only import from `@/data/types`).

- [ ] **Step 5: Replace emoji rendering with `ToolIcon` in the five listed files**

- [ ] **Step 6: Run the tests to verify they pass**

Run: `npm test`
Expected: PASS (existing 14 + 4 theme + 8 registry).

- [ ] **Step 7: Gates and commit**

Run: `npm run lint && npm run typecheck && npm run build`
Expected: all pass; build still lists the same 18 routes.
Commit: `git commit -m "Move tool page copy into tool folders and extend the registry"`

### Task 4: Favourites and recently used tools

**Files:**
- Create: `src/lib/personal/logic.ts`, `src/lib/personal/store.ts`
- Create: `src/components/personal/FavouriteButton.tsx`, `src/components/personal/RecordVisit.tsx`
- Test: `src/lib/personal/logic.test.ts`

**Interfaces:**
- Produces (`logic.ts`): `RECENT_LIMIT = 8`, `FAVOURITES_LIMIT = 50`, `parseSlugList(raw: string | null, limit: number): string[]`, `pushRecent(list: readonly string[], slug: string, limit = RECENT_LIMIT): string[]`, `toggleFavourite(list: readonly string[], slug: string, limit = FAVOURITES_LIMIT): string[]`, `keepKnown(list: readonly string[], known: ReadonlySet<string>): string[]`
- Produces (`store.ts`, client-only): `FAVOURITES_KEY = 'toolyana:favourites'`, `RECENT_KEY = 'toolyana:recent'`, `useFavourites(): readonly string[]`, `useRecent(): readonly string[]`, `useHydrated(): boolean`, `toggleFavouriteSlug(slug: string): void`, `recordRecent(slug: string): void`
- Produces: `FavouriteButton({ slug: string; name: string; variant?: 'icon' | 'button' })` (client; `aria-pressed`; label "Save {name} to favourites" / "Remove {name} from favourites"; filled `Star` in `spark` with `spark-strong` stroke when saved); `RecordVisit({ slug: string })` (client; records on mount, renders nothing)

- [ ] **Step 1: Write the failing test** `src/lib/personal/logic.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { keepKnown, parseSlugList, pushRecent, toggleFavourite } from './logic';

describe('parseSlugList', () => {
  it('returns [] for missing, invalid or non-array JSON', () => {
    expect(parseSlugList(null, 8)).toEqual([]);
    expect(parseSlugList('not json', 8)).toEqual([]);
    expect(parseSlugList('{"a":1}', 8)).toEqual([]);
  });
  it('keeps unique non-empty strings in order, up to the limit', () => {
    expect(parseSlugList('["a", 3, "b", "a", "", null, "c"]', 2)).toEqual(['a', 'b']);
  });
});

describe('pushRecent', () => {
  it('moves the slug to the front without duplicates', () => {
    expect(pushRecent(['a', 'b', 'c'], 'b')).toEqual(['b', 'a', 'c']);
  });
  it('caps the list', () => {
    expect(pushRecent(['a', 'b'], 'c', 2)).toEqual(['c', 'a']);
  });
});

describe('toggleFavourite', () => {
  it('adds new favourites to the front', () => {
    expect(toggleFavourite(['a'], 'b')).toEqual(['b', 'a']);
  });
  it('removes an existing favourite', () => {
    expect(toggleFavourite(['a', 'b'], 'a')).toEqual(['b']);
  });
  it('drops the oldest when full', () => {
    expect(toggleFavourite(['a', 'b'], 'c', 2)).toEqual(['c', 'a']);
  });
});

describe('keepKnown', () => {
  it('drops slugs that are no longer in the registry', () => {
    expect(keepKnown(['old', 'a'], new Set(['a']))).toEqual(['a']);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/personal/logic.test.ts`
Expected: FAIL, cannot resolve `./logic`.

- [ ] **Step 3: Implement `logic.ts`, then `store.ts`**

Store: one `createListStore(key, limit)` per list; `useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)`; snapshot cached by raw string so the array is referentially stable; server snapshot is a frozen empty array; `subscribe` adds the window `storage` listener and in-memory listeners; every `localStorage` access in try/catch (blocked storage = empty list, writes ignored).

- [ ] **Step 4: Implement `FavouriteButton` and `RecordVisit`**

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/lib/personal/logic.test.ts`
Expected: PASS (8 tests).

- [ ] **Step 6: Gates and commit**

Commit: `git commit -m "Add favourites and recently used tools stored in the browser"`

### Task 5: Search: logic, static index and command palette

**Files:**
- Create: `src/lib/search/logic.ts`, `src/data/search-index.ts`, `src/app/search-index.json/route.ts`
- Create: `src/components/search/open-search.ts`, `load-index.ts`, `SearchHost.tsx`, `CommandPalette.tsx`, `SearchTrigger.tsx`
- Test: `src/lib/search/logic.test.ts`

**Interfaces:**
- Consumes: `ToolIndexItem`, `toolIndex()`, `liveCategories()` (Task 3); `sortedPosts()` (`src/data/posts.ts`); `useRecent()` (Task 4); `Dialog`, `Kbd`, `ToolIcon` (Task 2).
- Produces (`src/lib/search/logic.ts`):
  - `type SearchKind = 'tool' | 'category' | 'post'`
  - `interface SearchItem { kind: SearchKind; id: string; title: string; description: string; href: string; keywords: string[]; icon?: IconName; group?: string; popularity?: number }`
  - `normalize(text: string): string`, `tokenize(query: string): string[]`, `scoreItem(item: SearchItem, tokens: readonly string[], query?: string): number`, `searchItems(items: readonly SearchItem[], query: string, limit = 20): SearchItem[]`
  - `toolToSearchItem(item: ToolIndexItem): SearchItem` (id = slug, title = name, description = summary, href `/tools/<slug>/`, group = categoryName, keywords = keywords)
  - `interface ShortcutEventLike { key: string; metaKey: boolean; ctrlKey: boolean; altKey: boolean; target: { tagName?: string; isContentEditable?: boolean } | null }`; `isSearchShortcut(e: ShortcutEventLike): boolean`
- Produces: `buildSearchIndex(): SearchItem[]` (tools, live categories with href `/category/<slug>/` and icon, posts with href `/blog/<slug>/` and `icon: 'file-text'`); route `GET /search-index.json`; `OPEN_SEARCH_EVENT = 'toolyana:open-search'`, `openSearch(query = ''): void`; `loadSearchIndex(): Promise<SearchItem[] | null>` (one cached fetch; `null` on failure); `SearchHost()` (client, mounted once in the layout); `CommandPalette({ initialQuery: string; onClose(): void })`; `SearchTrigger({ variant: 'field' | 'icon' | 'hero'; className? })`.

Scoring (not determined by the signature):

```
title = normalize(item.title); words = title.split(' ')
kw = item.keywords.map(normalize); kwWords = kw.flatMap(k => k.split(' '))
group = normalize(item.group ?? '').split(' '); desc = normalize(item.description)
score = normalize(query) === title ? 100 : 0
for each token t:
  title starts with t → +40
  else a title word starts with t → +30
  else a keyword word starts with t → +20
  else title contains t → +15
  else a keyword contains t → +10
  else a group word starts with t → +8
  else description contains t → +4
  else → return 0   (every token must match)
results: score > 0, sorted by score desc, popularity desc, title asc; first `limit`
```

`normalize`: lowercase, NFKD + strip combining marks, `&` → ` and `, non `[a-z0-9]` → space, collapse spaces, trim.

- [ ] **Step 1: Write the failing test** `src/lib/search/logic.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { isSearchShortcut, normalize, searchItems, tokenize, type SearchItem } from './logic';

const item = (o: Partial<SearchItem> & Pick<SearchItem, 'id' | 'title'>): SearchItem => ({
  kind: 'tool', description: '', href: `/tools/${o.id}/`, keywords: [], ...o,
});
const tips = item({ id: 'tips', title: 'No Tax on Tips and Overtime Deduction Calculator', description: 'Estimate your new federal deduction for tips and overtime pay.', keywords: ['irs', 'tax', 'overtime'], group: 'Tax & Salary Calculators', popularity: 30 });
const pay = item({ id: 'pay', title: '8th Pay Commission Salary Calculator', description: 'Estimate your new basic pay, salary hike and arrears under the 8th CPC.', keywords: ['cpc', 'fitment factor', 'salary'], group: 'Tax & Salary Calculators', popularity: 20 });
const resizer = item({ id: 'resizer', title: 'Free Online Image Resizer', description: 'Resize and convert JPG, PNG and WebP images in your browser.', keywords: ['resize', 'photo', 'jpg', 'png', 'webp', 'compress'], group: 'Image Tools', popularity: 10 });
const all = [tips, pay, resizer];
const ids = (q: string, items = all) => searchItems(items, q).map((i) => i.id);

describe('normalize and tokenize', () => {
  it('lowercases, strips accents and punctuation, and spells out &', () => {
    expect(normalize('  Résumé & CV!! ')).toBe('resume and cv');
  });
  it('splits words and ignores blanks', () => {
    expect(tokenize('IMAGE   resizer')).toEqual(['image', 'resizer']);
    expect(tokenize('   ')).toEqual([]);
  });
});

describe('searchItems', () => {
  it('returns nothing for a blank query', () => expect(ids('  ')).toEqual([]));
  it('matches title words by prefix', () => expect(ids('resiz')).toEqual(['resizer']));
  it('matches keywords', () => expect(ids('irs')).toEqual(['tips']));
  it('matches words inside multi-word keywords', () => expect(ids('factor')).toEqual(['pay']));
  it('handles messy input', () => expect(ids('  IMAGE  Résizer!! ')).toEqual(['resizer']));
  it('requires every word to match', () => expect(ids('image overtime')).toEqual([]));
  it('ranks title matches above description matches', () => expect(ids('pay')).toEqual(['pay', 'tips']));
  it('breaks ties by popularity', () => expect(ids('calculator')).toEqual(['tips', 'pay']));
  it('puts an exact title first', () => {
    const exact = item({ id: 'exact', title: 'Image Resizer', popularity: 0 });
    const longer = item({ id: 'longer', title: 'Bulk Image Resizer Pro', popularity: 99 });
    expect(ids('image resizer', [longer, exact])).toEqual(['exact', 'longer']);
  });
  it('respects the limit', () => expect(searchItems(all, 'calculator', 1)).toHaveLength(1));
});

describe('isSearchShortcut', () => {
  const ev = (o: Partial<Parameters<typeof isSearchShortcut>[0]> = {}) => ({
    key: 'k', metaKey: false, ctrlKey: false, altKey: false, target: { tagName: 'BODY' }, ...o,
  });
  it('opens on Cmd+K and Ctrl+K, even inside fields', () => {
    expect(isSearchShortcut(ev({ metaKey: true }))).toBe(true);
    expect(isSearchShortcut(ev({ key: 'K', ctrlKey: true, target: { tagName: 'INPUT' } }))).toBe(true);
  });
  it('opens on / outside text fields', () => expect(isSearchShortcut(ev({ key: '/' }))).toBe(true));
  it('ignores / while typing', () => {
    for (const tagName of ['INPUT', 'TEXTAREA', 'SELECT']) {
      expect(isSearchShortcut(ev({ key: '/', target: { tagName } }))).toBe(false);
    }
    expect(isSearchShortcut(ev({ key: '/', target: { tagName: 'DIV', isContentEditable: true } }))).toBe(false);
  });
  it('ignores plain k and modified /', () => {
    expect(isSearchShortcut(ev())).toBe(false);
    expect(isSearchShortcut(ev({ key: '/', ctrlKey: true }))).toBe(false);
    expect(isSearchShortcut(ev({ key: 'k', metaKey: true, altKey: true }))).toBe(false);
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/search/logic.test.ts`
Expected: FAIL, cannot resolve `./logic`.

- [ ] **Step 3: Implement `src/lib/search/logic.ts`**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/lib/search/logic.test.ts`
Expected: PASS (16 tests).

- [ ] **Step 5: Implement `buildSearchIndex` and the route; verify the static file**

Run: `npm run build && ls out/search-index.json && head -c 200 out/search-index.json`
Expected: a file (not a folder) starting with `[{"kind":"tool"`. If a folder is produced instead, generate the file from a `postbuild` script that imports nothing from Next and writes `out/search-index.json`, and note it in the spec.

- [ ] **Step 6: Implement the palette and triggers**

`SearchHost` listens for `OPEN_SEARCH_EVENT` and `keydown` (`isSearchShortcut` → `preventDefault`), keeps `{ open, query, session }`, and renders `<CommandPalette key={session} …/>` (loaded with `next/dynamic`, `ssr: false`) only while open. `CommandPalette`: `Dialog variant="palette"`; input `role="combobox"` with `aria-controls`, `aria-activedescendant`, `aria-autocomplete="list"`; `role="listbox"` with grouped `role="option"` rows; empty query shows Recent (from `useRecent()`, pruned to the index) then Popular (top 5 tools by popularity); typing shows Tools / Categories / Guides from `searchItems(items, query, 12)`; ↑/↓/Home/End move, Enter navigates with `router.push`, Esc closes; mouse move sets the active row; loading shows `Spinner`, a failed index shows `ErrorState` with a link to `/tools/`; no results shows `EmptyState` with "Browse all tools" and "Request a tool" (`/contact/`). `SearchTrigger` calls `openSearch()`; the shortcut label is `⌘K` on Apple platforms and `Ctrl K` elsewhere, read after hydration.

- [ ] **Step 7: Gates and commit**

Commit: `git commit -m "Add site search with a static index and command palette"`

### Task 6: Site shell: header, menus, drawer, footer

**Files:**
- Create: `src/components/layout/SiteHeader.tsx`, `ToolsMenu.tsx`, `ToolsMenuPanel.tsx`, `MobileNav.tsx`, `MobileNavPanel.tsx`, `SiteFooter.tsx`
- Create: `src/components/theme/theme-store.ts`, `ThemeToggle.tsx`, `ThemeSwitcher.tsx`
- Modify: `src/app/layout.tsx`, `src/components/layout/Breadcrumbs.tsx`, `src/components/ads/AdSlot.tsx` (placeholder classes only)
- Modify (wrap content in `Container`): every page under `src/app/` that the shell no longer pads
- Delete: `src/components/layout/Header.tsx`, `src/components/layout/Footer.tsx`

**Interfaces:**
- Consumes: Task 1 theme helpers; `Logo`, `Container`, `IconButton`, `Dialog`, `usePathOpen`, `ToolIcon`, `Segmented` (Task 2); `liveCategories()`, `popularTools()`, `tools` (Task 3); `SearchHost`, `SearchTrigger` (Task 5).
- Produces: `useThemePreference(): ThemePreference`, `useResolvedTheme(): ResolvedTheme`, `setThemePreference(p: ThemePreference): void` (writes storage, applies class and `colorScheme`, notifies; listens to `matchMedia` changes while `system`); `ThemeToggle()` (icon button; flips the resolved theme; label "Switch to dark theme"/"Switch to light theme"); `ThemeSwitcher()` (Light / Dark / System segmented); `SiteHeader()`, `SiteFooter()`; `ToolsMenu({ children })` and `MobileNav({ children })` are client shells around server-rendered panels and close on route change, Esc, outside click and link click.

- [ ] **Step 1: Implement the theme store and switches**

- [ ] **Step 2: Implement header, Tools menu, mobile drawer and footer per spec §6.2**

Header 64px, sticky, `bg-canvas/80 backdrop-blur border-b border-line`. Desktop: Logo · Tools · Blog · spacer · `SearchTrigger variant="field"` (lg+) or `"icon"` · `ThemeToggle`. Below `md`: Logo · spacer · search icon · menu button. Tools panel: categories (icon, name, count, description) + Popular tools + "Browse all N tools". Footer: brand + privacy line; Tools; Resources (Blog, About, Contact); Legal (Privacy, Terms); Studio card (existing copy, links to `/contact/`); bottom bar © year + `ThemeSwitcher`.

- [ ] **Step 3: Restructure `layout.tsx`**

Skip link (token-styled), `SiteHeader`, `<main id="main" className="flex-1">` without a container, `SiteFooter`, `SearchHost`, AdSense script unchanged. Wrap each page's content in `<Container className="py-10">` so they render as before until redesigned.

- [ ] **Step 4: Browser check**

At 1440 and 390 wide on `http://localhost:3000/`: Tools menu opens/closes with mouse and keyboard (Esc returns focus to the trigger); drawer opens from the menu button, traps focus, closes on link click; `⌘K` and `/` open the palette, typing "resize" + Enter lands on the image resizer; theme toggle flips without reload; no console errors.

- [ ] **Step 5: Gates and commit**

Commit: `git commit -m "Add the new header, tools menu, mobile drawer and footer"`

### Task 7: Tool cards and the directory

**Files:**
- Create: `src/lib/directory/logic.ts`, `src/components/tools/ToolCard.tsx` (replaces `src/components/ToolCard.tsx`), `src/components/tools/CategoryCard.tsx`, `src/components/tools/ToolDirectory.tsx`
- Modify: `src/app/tools/page.tsx`, `src/app/category/[cat]/page.tsx`, every importer of the old `ToolCard`
- Test: `src/lib/directory/logic.test.ts`

**Interfaces:**
- Consumes: `ToolIndexItem`, `CategorySummary`, `Region`, `REGIONS` (Task 3); `scoreItem`, `tokenize`, `toolToSearchItem` (Task 5); `useFavourites`, `FavouriteButton` (Task 4); `ToolIcon`, `Badge`, `EmptyState`, `SearchInput`/`TextField`, `SelectField` (Task 2).
- Produces (`logic.ts`): `type SortKey = 'popular' | 'az' | 'newest'`; `interface DirectoryState { q: string; category: CategorySlug | 'all'; region: Region | 'all'; sort: SortKey; favouritesOnly: boolean }`; `DEFAULT_DIRECTORY_STATE` (`q ''`, `'all'`, `'all'`, `'popular'`, `false`); `filterAndSort(items: readonly ToolIndexItem[], s: DirectoryState, favourites: readonly string[]): ToolIndexItem[]` (region `US`/`IN` also include `Global` tools; with a query and the default sort, order by relevance); `parseDirectoryState(search: string, categories: readonly string[]): DirectoryState`; `serializeDirectoryState(s: DirectoryState): string` (`''` or `?…`, defaults omitted, `fav=1`); `toolCountLabel(n: number): string` ("1 tool", "3 tools").
- Produces: `ToolCardData = Pick<ToolIndexItem, 'slug' | 'name' | 'summary' | 'icon'> & Partial<Pick<ToolIndexItem, 'region' | 'isNew' | 'categoryName'>>`; `ToolCard({ tool: ToolCardData; variant?: 'default' | 'compact'; showFavourite?: boolean })` (shared server/client; stretched-link title, favourite button above it, `New` and region badges); `CategoryCard({ category: CategorySummary; tools: ToolCardData[] })` (count reads "1 tool" / "N tools" everywhere via `toolCountLabel`); `ToolDirectory({ items: ToolIndexItem[]; categories: CategorySummary[]; lockedCategory?: CategorySlug })` (client; state derived from the URL through `useSyncExternalStore` with server snapshot `''`; updates with `history.replaceState`; chips are `<button aria-pressed>` that wrap; result count in `aria-live="polite"`; empty state with "Clear filters", "Browse categories", "Request a tool").

- [ ] **Step 1: Write the failing test** `src/lib/directory/logic.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import type { ToolIndexItem } from '@/data/types';
import { DEFAULT_DIRECTORY_STATE as D, filterAndSort, parseDirectoryState, serializeDirectoryState, toolCountLabel } from './logic';

const base = { summary: '', categoryName: '', icon: 'calculator', keywords: [], tier: 'free', isNew: false } as const;
const items: ToolIndexItem[] = [
  { ...base, keywords: [], slug: 'tips', name: 'No Tax on Tips Calculator', category: 'finance', region: 'US', added: '2026-12-14', popularity: 30 },
  { ...base, keywords: [], slug: 'pay', name: '8th Pay Commission Calculator', category: 'finance', region: 'IN', added: '2026-12-10', popularity: 20 },
  { ...base, keywords: [], slug: 'resize', name: 'Image Resizer', category: 'image', region: 'Global', added: '2026-12-20', popularity: 10 },
];
const ids = (s: Partial<typeof D>, fav: string[] = []) => filterAndSort(items, { ...D, ...s }, fav).map((i) => i.slug);

describe('filterAndSort', () => {
  it('lists everything by popularity by default', () => expect(ids({})).toEqual(['tips', 'pay', 'resize']));
  it('filters by category', () => expect(ids({ category: 'image' })).toEqual(['resize']));
  it('includes worldwide tools in a region', () => expect(ids({ region: 'US' })).toEqual(['tips', 'resize']));
  it('keeps only favourites when asked', () => expect(ids({ favouritesOnly: true }, ['resize'])).toEqual(['resize']));
  it('sorts A to Z and newest first', () => {
    expect(ids({ sort: 'az' })).toEqual(['pay', 'resize', 'tips']);
    expect(ids({ sort: 'newest' })).toEqual(['resize', 'tips', 'pay']);
  });
  it('searches with relevance order', () => {
    expect(ids({ q: 'calculator' })).toEqual(['tips', 'pay']);
    expect(ids({ q: 'image' })).toEqual(['resize']);
  });
});

describe('directory URL state', () => {
  it('reads valid params', () => {
    expect(parseDirectoryState('?q=tax&category=finance&region=IN&sort=az&fav=1', ['finance', 'image'])).toEqual({
      q: 'tax', category: 'finance', region: 'IN', sort: 'az', favouritesOnly: true,
    });
  });
  it('falls back to defaults for unknown values', () => {
    expect(parseDirectoryState('?category=nope&region=xx&sort=foo&fav=yes', ['finance'])).toEqual(D);
  });
  it('omits defaults when writing', () => {
    expect(serializeDirectoryState(D)).toBe('');
    expect(serializeDirectoryState({ ...D, q: 'image resizer', sort: 'newest' })).toBe('?q=image+resizer&sort=newest');
  });
});

describe('toolCountLabel', () => {
  it('pluralises', () => {
    expect(toolCountLabel(1)).toBe('1 tool');
    expect(toolCountLabel(3)).toBe('3 tools');
  });
});
```

- [ ] **Step 2: Run it to verify it fails**

Run: `npx vitest run src/lib/directory/logic.test.ts`
Expected: FAIL, cannot resolve `./logic`.

- [ ] **Step 3: Implement `logic.ts`**

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run src/lib/directory/logic.test.ts`
Expected: PASS (10 tests).

- [ ] **Step 5: Build the cards, `ToolDirectory`, `/tools/` (PageHeader "All tools", "N free tools in M categories. Everything runs in your browser.") and `/category/<slug>/` (icon header, locked directory, "Explore other categories"; empty categories keep `noindex` and show an `EmptyState`)**

- [ ] **Step 6: Browser check**

`/tools/?q=resize` shows only the image resizer on load; clearing the field restores all three and the URL; region "India" shows the pay calculator and the image resizer; `/tools/?sort=foo` shows all three; star a tool, reload, "Favourites" chip shows it.

- [ ] **Step 7: Gates and commit**

Commit: `git commit -m "Add tool cards and a searchable, filterable directory"`

### Task 8: Home page

**Files:**
- Create: `src/components/home/Hero.tsx`, `QuickPicks.tsx`, `TrustStrip.tsx`, `FavouritesSection.tsx`, `src/components/blog/PostCard.tsx`, `src/components/search/useToolLookup.ts`
- Modify: `src/app/page.tsx`

**Interfaces:**
- Consumes: `popularTools`, `toolIndex`, `liveCategories` (Task 3); `useRecent`, `useFavourites`, `useHydrated`, `keepKnown` (Task 4); `loadSearchIndex`, `SearchTrigger` (Task 5); `ToolCard`, `CategoryCard` (Task 7); `sortedPosts`, `formatDate` (`src/data/posts.ts`).
- Produces: `useToolLookup(slugs: readonly string[]): SearchItem[] | null` (client; loads the index only when `slugs` is non-empty; returns matching tool items in `slugs` order, unknown slugs dropped); `QuickPicks({ popular: { slug: string; name: string }[] })` (fixed-height row: "Popular:" chips on the server and for new visitors, "Jump back in:" with up to 4 recent tools once hydrated); `FavouritesSection()` (renders nothing until hydrated and non-empty; compact `ToolCard`s); `PostCard({ post: Post; minutes?: number })`.

- [ ] **Step 1: Build the sections per spec §9.1**

Hero copy: eyebrow "Free · Private · No sign-up"; H1 "Free online tools that **just work**" (`just work` in `text-accent`); subline "Calculators, image and PDF tools that run in your browser. Nothing is uploaded."; `SearchTrigger variant="hero"` with placeholder "Search tools, e.g. "resize image""; `bg-grid` motif. Trust strip items: "Runs in your browser" / "Files and numbers never leave your device."; "Free to use" / "No sign-up. Supported by ads."; "Checked against official sources" / "Each calculator shows when it was last reviewed.". Then Popular tools (`SectionHeader` with "View all tools" link), `FavouritesSection`, Browse by category, Latest guides. JSON-LD (WebSite, Organization) unchanged.

- [ ] **Step 2: Browser check**

First visit: chip row reads "Popular:"; after opening a tool and returning, it reads "Jump back in:" with no layout shift (row height identical). Star a tool: "Your favourites" appears below Popular tools. Both themes at 390, 768 and 1440.

- [ ] **Step 3: Gates and commit**

Commit: `git commit -m "Redesign the home page"`

### Task 9: Tool page template and the three tools

**Files:**
- Create: `src/components/tools/ToolPageHeader.tsx`, `ShareButton.tsx`, `RelatedTools.tsx`
- Modify: `src/app/tools/[slug]/page.tsx`
- Modify (tokens and shared components only): `src/tools/tips-overtime-deduction/TipsOvertimeCalculator.tsx`, `src/tools/eighth-pay-commission/PayCommissionCalculator.tsx`, `src/tools/image-resizer/ImageResizer.tsx`

**Interfaces:**
- Consumes: `FavouriteButton`, `RecordVisit` (Task 4); `ToolIcon`, `Badge`, `Alert`, `AccordionItem`, `buttonClasses`, `ResultHero`, `Panel` (Task 2); `toIndexItem`, `relatedTools`, `getCategory`, `regionLabel` (Task 3); `ToolCard` compact (Task 7).
- Produces: `ToolPageHeader({ tool: Tool; categoryName: string })` (icon, `h1`, summary, badges "Runs in your browser", "Free", region (if not Global), "Reviewed {formatDate(updated)}", actions: `FavouriteButton variant="button"` + `ShareButton`); `ShareButton({ title: string; path: string })` (client; `navigator.share` when available on touch devices, else copy `SITE.url + path`; "Link copied" for 2s in an `aria-live` region); `RelatedTools({ tools: Tool[] })`.

- [ ] **Step 1: Rebuild the page per spec §9.4**

Order: `JsonLd` (unchanged objects) → `Breadcrumbs` → `ToolPageHeader` → `<section aria-label="Tool">ToolRenderer</section>` → disclaimer as `Alert tone="warning"` → `AdSlot slot="tool-below-fold"` → grid (`lg:grid-cols-3`): article (`h2` "About this tool" + `tool.intro`, `h2` "How to use this tool" + numbered steps, `AdSlot slot="tool-in-content" minHeight={250}`, `h2` "Frequently asked questions" + `AccordionItem`s) and aside (`RelatedTools`, `AdSlot slot="tool-sidebar" minHeight={600} className="hidden lg:block"`, sticky) → `RecordVisit`.

- [ ] **Step 2: Move the three tools onto tokens**

Replace every hard-coded colour class; big result numbers use `ResultHero`; notes and errors use `Alert`; the download anchor uses `buttonClasses({ variant: 'primary', block: true })`; the drop zone uses `border-line-strong`/`bg-surface-2`, active `border-accent bg-accent-soft`; results panels `lg:sticky lg:top-24`. No logic, state or handler changes.

- [ ] **Step 3: Verify results are unchanged**

Run: `npm test` (the 14 tool tests pass). In the browser, with defaults: the 8th Pay calculator (basic 35400, DA 63, X city, factor 2.57) shows new basic **₹90,978** and 8th CPC gross **₹1,12,813**; the tips calculator (single, MAGI 65,000, tips 8,000, 200 OT hours at $22, time and a half, 22%) shows total deduction **$10,200** and estimated tax saved **$2,244**; the resizer still resizes a PNG and downloads a JPG.

- [ ] **Step 4: Gates and commit**

Commit: `git commit -m "Redesign tool pages and move the three tools onto the design system"`

### Task 10: Blog, static pages and 404

**Files:**
- Create: `src/lib/reading-time.ts`, `src/data/post-stats.ts`
- Modify: `src/app/blog/page.tsx`, `src/app/blog/[slug]/page.tsx`, `src/components/PageShell.tsx`, `src/app/about/page.tsx`, `src/app/contact/page.tsx`, `src/app/privacy/page.tsx`, `src/app/terms/page.tsx`, `src/app/not-found.tsx`, `src/mdx-components.tsx` (link styling only if needed)
- Test: `src/lib/reading-time.test.ts`

**Interfaces:**
- Produces: `readingMinutes(text: string, wordsPerMinute = 200): number` (whitespace word count, rounded up, minimum 1); `postReadingMinutes(slug: string): number` (server-only; reads `src/content/blog/<slug>.mdx` with `fs`).

- [ ] **Step 1: Write the failing test** `src/lib/reading-time.test.ts`

```ts
import { describe, expect, it } from 'vitest';
import { readingMinutes } from './reading-time';

describe('readingMinutes', () => {
  it('rounds up at 200 words a minute', () => expect(readingMinutes('word '.repeat(450))).toBe(3));
  it('is at least one minute', () => expect(readingMinutes('')).toBe(1));
});
```

- [ ] **Step 2: Run it to verify it fails, implement, run it to verify it passes**

Run: `npx vitest run src/lib/reading-time.test.ts` → FAIL, then PASS (2 tests).

- [ ] **Step 3: Redesign the pages per spec §9.5**

Blog index: `PageHeader` (eyebrow "Guides", title "Blog", the existing meta description as text) + `PostCard`s. Post: breadcrumbs, `h1`, date · "{n} min read", tool CTA as a compact `ToolCard` headed "Try the free tool", `.prose-tool` body, `AdSlot slot="blog-after-article"`. `PageShell`: `PageHeader` + prose card. Privacy: `updated="22 December 2026"` and a new `h2` "Saved on your device" after "Files and numbers you enter": "To make the site easier to use, we save your favourite tools, the tools you used recently and your light or dark theme choice in your browser's local storage. This information stays on your device, is never sent to us, and is deleted when you clear this site's data in your browser." 404: icon tile, "Page not found", "The page may have moved. Search for a tool or browse the popular ones below.", `SearchTrigger variant="hero"`, popular tools, "Browse all tools".

- [ ] **Step 4: Gates and commit**

Commit: `git commit -m "Redesign the blog, static pages and 404"`

### Task 11: Accounts and subscription foundation (switched off)

**Files:**
- Modify: `src/config/site.ts`, `src/app/layout.tsx`, `src/components/layout/SiteHeader.tsx`
- Create: `src/lib/account/types.ts`, `plans.ts`, `entitlements.ts`, `adapter.ts`, `preview-adapter.ts`
- Create: `src/components/account/AccountProvider.tsx`, `AccountSlot.tsx`, `UserMenu.tsx`, `ProBadge.tsx`, `UpgradePrompt.tsx`, `UsageMeter.tsx`, `PlanCard.tsx`, `AuthCard.tsx`, `AccountNav.tsx`, `PreviewBanner.tsx`
- Create: `src/app/(account)/pricing/page.tsx`, `signin/page.tsx`, `signup/page.tsx`, `account/layout.tsx`, `account/page.tsx`, `account/settings/page.tsx`, `account/billing/page.tsx`
- Test: `src/lib/account/entitlements.test.ts`, `src/app/sitemap.test.ts`

**Interfaces:**
- Produces (`site.ts`): `type AccountsMode = 'off' | 'preview'`; `ACCOUNTS_MODE` (`'preview'` only when `process.env.NEXT_PUBLIC_ACCOUNTS_MODE === 'preview'`); `ACCOUNTS_ENABLED = ACCOUNTS_MODE !== 'off'`.
- Produces (`types.ts`): `PlanId = 'free' | 'pro'`; `User { id; name; email }`; `Session { user: User; planId: PlanId; createdAt: string }`; `PlanLimits { batchFiles: number; maxFileMb: number; dailyExports: number; ads: boolean }`; `NumericLimit = 'batchFiles' | 'maxFileMb' | 'dailyExports'`; `Plan { id; name; tagline; priceMonthly: number | null; priceYearly: number | null; features: string[]; limits: PlanLimits; highlighted?: boolean }`.
- Produces (`plans.ts`): `PLANS: Record<PlanId, Plan>` — Free: `limits { batchFiles: 1, maxFileMb: 25, dailyExports: 20, ads: true }`, features "Every free tool", "Runs in your browser", "Favourites on this device"; Pro: `limits { batchFiles: 50, maxFileMb: 200, dailyExports: Infinity, ads: false }`, features "No ads", "Batch processing up to 50 files", "Files up to 200 MB", "Favourites on all your devices", "Early access to new tools", `highlighted: true`; both prices `null` (shown as "Price to be announced"); `PLAN_ORDER: PlanId[] = ['free', 'pro']`.
- Produces (`entitlements.ts`): `canUseTool(tier: ToolTier, plan: PlanId): boolean`, `limitFor(plan: PlanId, key: NumericLimit): number`, `type UsageLevel = 'ok' | 'warning' | 'reached'`, `usageLevel(used: number, limit: number): UsageLevel` (≥ 80% warning, ≥ 100% reached, `Infinity` ok), `usagePercent(used: number, limit: number): number` (0–100, `Infinity` → 0).
- Produces (`adapter.ts`): `interface AuthAdapter { getSession(): Session | null; subscribe(listener: () => void): () => void; signIn(i: { email: string; password: string }): Promise<Session>; signUp(i: { name: string; email: string; password: string }): Promise<Session>; signOut(): Promise<void> }`. `previewAdapter: AuthAdapter` keeps a sample session in `localStorage['toolyana:preview-session']`, never touches the network, signs in any email as plan `free`.
- Produces (components): `AccountProvider({ children })` + `useAccount(): { session: Session | null; adapter: AuthAdapter }`; `AccountSlot()` (Sign in button or `UserMenu`); `UsageMeter({ label: string; used: number; limit: number })` (`role="progressbar"`, `aria-valuenow`, text "17 of 20 used", warning/reached colours plus text); `UpgradePrompt({ title: string; children; compact?: boolean })` (links to `/pricing/`); `PlanCard({ plan: Plan; current?: boolean })`; `ProBadge()`; `PreviewBanner()` ("Preview mode: accounts and plans use sample data. Nothing is sent anywhere."); `AuthCard({ mode: 'signin' | 'signup' })`; `AccountNav()` (Overview, Settings, Billing; `aria-current`).

- [ ] **Step 1: Write the failing tests**

`src/lib/account/entitlements.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import { canUseTool, limitFor, usageLevel, usagePercent } from './entitlements';

describe('entitlements', () => {
  it('lets every plan use free tools and only Pro use Pro tools', () => {
    expect(canUseTool('free', 'free')).toBe(true);
    expect(canUseTool('pro', 'free')).toBe(false);
    expect(canUseTool('pro', 'pro')).toBe(true);
  });
  it('reads plan limits', () => {
    expect(limitFor('free', 'batchFiles')).toBe(1);
    expect(limitFor('pro', 'batchFiles')).toBe(50);
  });
  it('reports usage levels', () => {
    expect(usageLevel(10, 20)).toBe('ok');
    expect(usageLevel(16, 20)).toBe('warning');
    expect(usageLevel(20, 20)).toBe('reached');
    expect(usageLevel(5, Infinity)).toBe('ok');
  });
  it('caps usage percent', () => {
    expect(usagePercent(5, 20)).toBe(25);
    expect(usagePercent(30, 20)).toBe(100);
    expect(usagePercent(5, Infinity)).toBe(0);
  });
});
```

`src/app/sitemap.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import sitemap from './sitemap';

describe('sitemap', () => {
  it('lists tools and live categories but never account pages', () => {
    const urls = sitemap().map((e) => e.url);
    expect(urls).toContain('https://toolyana.com/tools/image-resizer/');
    expect(urls).toContain('https://toolyana.com/category/finance/');
    expect(urls).not.toContain('https://toolyana.com/category/pdf/');
    expect(urls.some((u) => /\/(account|pricing|signin|signup)\//.test(u))).toBe(false);
  });
});
```

- [ ] **Step 2: Run them to verify the entitlements test fails**

Run: `npx vitest run src/lib/account src/app/sitemap.test.ts`
Expected: entitlements FAIL (missing module); sitemap PASS (it guards the future).

- [ ] **Step 3: Implement the account library; run the tests to verify they pass**

Run: `npx vitest run src/lib/account`
Expected: PASS (4 tests).

- [ ] **Step 4: Implement components and pages**

Every account page and `account/layout.tsx` starts with `if (!ACCOUNTS_ENABLED) notFound();` and uses `pageMetadata({ …, noindex: true })`. Root layout renders `PreviewBanner` and wraps children in `AccountProvider` only when `ACCOUNTS_ENABLED`; `SiteHeader` renders `AccountSlot` only when `ACCOUNTS_ENABLED` (loaded with `next/dynamic`). Dashboard sample usage: "Exports today" 17 of 20, "Batch size" 1 of 1 file. Billing history: `EmptyState` "No invoices yet". Settings: name/email fields, `ThemeSwitcher`, default region select (stored as `toolyana:default-region`), disabled "Delete account" in a danger zone. Sign up has disabled "Continue with Google" placeholder labelled "coming later".

- [ ] **Step 5: Verify both modes**

Off: `npm run build`, then `ls out/pricing/ out/account/` and open `out/pricing/index.html`.
Expected: either no output folder or the 404 view with `<meta name="robots" content="noindex"/>`; build succeeds; no "Sign in" anywhere in `out/index.html`. If `notFound()` fails the build, switch those pages to rendering the shared not-found view with `noindex` metadata and record it in the spec.
Preview: `NEXT_PUBLIC_ACCOUNTS_MODE=preview npm run build && python3 -m http.server 3100 --directory out` (background), check `/pricing/`, `/signin/` → sign in → `/account/`, `/account/settings/`, `/account/billing/`, sign out; stop the server; run `npm run build` again so `out/` is back in production mode.

- [ ] **Step 6: Gates and commit**

Commit: `git commit -m "Add the switched-off accounts and plans foundation"`

### Task 12: Documentation

**Files:**
- Modify: `CLAUDE.md`, `README.md`

- [ ] **Step 1: Update CLAUDE.md**

"Adding a tool": folder with `meta.ts` (all page copy + `icon`, `added`, `keywords`, `popularity`), component, `logic.ts`, `logic.test.ts`; one import in `src/data/tools.ts`; one line in `ToolRenderer.tsx`. Rules: fix the path to `src/app/globals.css`; semantic tokens only; primitives from `src/components/ui/`; icons through `src/components/icons/registry.ts`; check both themes; client components never import `@/data/tools`; accounts stay off unless `NEXT_PUBLIC_ACCOUNTS_MODE=preview`.

- [ ] **Step 2: Update README**

Project structure, the design system location, `NEXT_PUBLIC_ACCOUNTS_MODE`, `/search-index.json`, favourites/recent storage keys.

- [ ] **Step 3: Commit**

Commit: `git commit -m "Document the design system, registry and accounts switch"`

### Task 13: QA pass and report

**Files:**
- Create: `docs/superpowers/reports/2026-12-22-platform-redesign-report.md`
- Modify: whatever the checks find

- [ ] **Step 1: Gates**

Run: `npm test && npm run lint && npm run typecheck && npm run build`
Expected: all pass; `out/` has every page from Task 3's route list plus `search-index.json`.

- [ ] **Step 2: Browser matrix**

For `/`, `/tools/`, `/category/finance/`, `/category/pdf/`, the three tool pages, `/blog/`, the post, `/about/`, `/contact/`, `/privacy/`, `/terms/`, a 404 URL: widths 390, 768, 1024, 1440, light and dark. Check: no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`), no console errors, one `h1`, visible focus while tabbing, tool visible in the first 844px on a 390-wide phone.

- [ ] **Step 3: Fix, re-run gates, commit fixes**

- [ ] **Step 4: Write the report**

What changed (by spec section), test results with counts, the browser matrix, known limits, and what the owner does to switch on accounts later.

- [ ] **Step 5: Commit**

Commit: `git commit -m "Add the redesign QA report"`
