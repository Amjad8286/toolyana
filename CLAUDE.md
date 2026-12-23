# Toolyana

Free online tools site (toolyana.com) monetised with Google AdSense. Next.js 16 (App Router, static export to `out/`), React 19, TypeScript strict, Tailwind v4, MDX blog, deployed to Cloudflare Pages.

## Commands

- `npm run dev` – local dev at http://localhost:3000
- `npm run build` – static export into `out/` (must pass before every commit, with `npm run lint` and `npm run typecheck`; run the typecheck after the build, which refreshes `.next/types`)
- `npm test` – Vitest unit tests (`src/**/*.test.ts`)
- `npm run format` – Prettier, with the Tailwind class sorter
- `npm run deploy` – build and deploy with Wrangler (needs `wrangler login`)
- `npm run brand` – regenerate the logo SVGs in `public/brand/` and `public/favicon.svg` from `scripts/brand/geometry.mjs` (the PNG icons and OG image are re-exported separately)

## Adding a tool

1. Create `src/tools/<name>/` with:
   - `logic.ts` (pure functions) and `logic.test.ts`;
   - the React component, starting with `'use client'`;
   - `meta.ts`: a default export that `satisfies Tool` (`src/data/types.ts`). It holds all the page copy: slug, SEO title ≤60 chars, h1, description 140–160 chars, summary, intro, howTo, FAQs and the `updated` date. It also holds the listing data: `category`, `icon` (a key from the icon registry) and `added` (launch date, which drives the "New" badge for 30 days), plus optional `region`, `keywords` (search synonyms, not shown), `popularity` (orders "Popular tools") and `disclaimer`.
2. Import the meta in `src/data/tools.ts` and add it to `tools`.
3. Add one line for the component in `src/components/ToolRenderer.tsx`.

Pages, the sitemap, category listings, the all-tools directory, the Tools menu, search (`/search-index.json`), related tools and JSON-LD (WebApplication, HowTo, FAQPage, BreadcrumbList) are generated automatically. `src/data/registry.test.ts` checks every entry's slug, category, icon, dates, steps and FAQs.

## Rules

- Tools run 100% in the browser. Never upload user files or send entered values anywhere.
- Keep calculation logic out of components, in `logic.ts`, with tests.
- Calculators with legal or tax rules: cite the official source, set `updated`, and add a `disclaimer`.
- All AdSense markup goes through `src/components/ads/AdSlot.tsx`; ads stay off until `NEXT_PUBLIC_ADSENSE_CLIENT` is set.
- Static export only: no API routes, server actions, middleware or `dynamicParams: true`. Dynamic routes need `generateStaticParams`. A route handler is allowed only as a `force-static` GET that writes a file at build time, like `src/app/search-index.json/route.ts`.
- Use `pageMetadata()` from `src/lib/seo.ts` for every page's metadata, and `<JsonLd>` for structured data.
- Blog: add `src/content/blog/<slug>.mdx` and an entry in `src/data/posts.ts`.
- Client components never import `@/data/tools`, `@/data/posts`, `@/data/search-index` or a tool's `meta.ts`, which would ship every page's copy to the browser. Pass `ToolIndexItem`s down from a server component, or look tools up with `useToolLookup()` (it loads `/search-index.json`).
- Use Context7 for up-to-date library docs (Next.js, React, Tailwind) and the Playwright MCP to check pages in a real browser.

## Design system

- Use the UI UX Pro Max skill for UI work and keep the existing brand colours in `src/app/globals.css`.
- The tokens live in `src/app/globals.css`. Use only the semantic ones, never palette classes (`bg-white`, `text-slate-600`, `brand-*`) or hex values, so light and dark both work:
  - colours: `canvas`, `surface`, `surface-2`, `fg`, `fg-muted`, `line`, `primary`, `on-primary`, `accent-soft`, `danger` and the rest;
  - radii and shadows: `rounded-card`, `rounded-control`, `shadow-card`, `shadow-lift`;
  - fonts: `font-display` for headings, `font-sans` for text.
- Build from the primitives in `src/components/ui/` (Button, IconButton, Card, Badge, Alert, fields, Dialog, Accordion, PageHeader, SectionHeader, States) before writing new markup.
- Icons are lucide-react, through `src/components/icons/registry.ts`. Data names an icon by its registry key, and an unknown key fails the typecheck.
- Check every UI change in light and dark, at 390px and 1440px wide:
  - card grids start with `grid-cols-1`;
  - touch targets are at least 44px;
  - motion respects `prefers-reduced-motion`.

## Accounts and plans (future, switched off)

- Sign-in, the dashboard and Pro are a future plan, off unless `NEXT_PUBLIC_ACCOUNTS_MODE=preview`. Preview mode turns on the screens with sample data kept in the browser, and has no real backend. Never set it in production.
- Account code lives only in `src/components/account/`, `src/app/(account)/` and `src/lib/account/`.
- Shared layout code reaches account code only through `src/components/account/lazy.ts`, so off builds leave it out. Account pages call `notFound()` when off and are noindex.
- A real backend plugs in by implementing `AuthAdapter` (`src/lib/account/adapter.ts`) and swapping it for `previewAdapter` on the one `adapter` line in `src/components/account/AccountProvider.tsx`.
