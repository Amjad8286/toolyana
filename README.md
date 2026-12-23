# Toolyana

Free, fast and private online tools: tax and salary calculators, image tools and PDF tools. Live at [toolyana.com](https://toolyana.com).

**Stack:** Next.js 16 (App Router, static export) · React 19 · TypeScript (strict) · Tailwind CSS v4 · MDX blog · lucide-react icons · Cloudflare Pages

## Tools included

| Tool                                     | Path                                          | Market |
| ---------------------------------------- | --------------------------------------------- | ------ |
| No Tax on Tips & Overtime Calculator     | `/tools/no-tax-on-tips-overtime-calculator`   | US     |
| 8th Pay Commission Salary Calculator     | `/tools/8th-pay-commission-salary-calculator` | India  |
| Image Resizer (JPG/PNG/WebP, in-browser) | `/tools/image-resizer`                        | Global |

## Getting started

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests (Vitest)
npm run lint       # ESLint (next/core-web-vitals)
npm run build      # static export into out/
npm run typecheck  # TypeScript (run after a build, which refreshes .next/types)
npm run format     # Prettier, with the Tailwind class sorter
npm start          # serve out/ locally
npm run brand      # regenerate the logo SVGs from scripts/brand/
```

## Project structure

```
src/
  app/                    Next.js App Router
    layout.tsx            header, footer, fonts, theme script, AdSense script (only when enabled)
    globals.css           design tokens: light and dark colours, radii, shadows, fonts, motion
    page.tsx              home
    tools/                all-tools directory (search and filters); tools/[slug]/ is every tool page
    category/[cat]/       category listings
    blog/                 guides index; blog/[slug]/ is each MDX post
    (account)/            pricing, sign-in and account pages (off unless the accounts preview is on)
    search-index.json/    the search palette's index, written at build time
    about, contact, privacy, terms, not-found
    sitemap.ts, robots.ts
  components/
    ui/                   design-system primitives: Button, Card, Badge, Alert, fields, Dialog…
    layout/               header, Tools menu, mobile menu, footer, breadcrumbs, logo
    tools/                ToolCard, CategoryCard, ToolDirectory, tool page header, related tools
    home/                 home page sections
    search/               search palette (⌘K, Ctrl+K or /) and tool lookup
    personal/             favourite button, recent-tools recorder
    theme/                light, dark and system theme controls
    account/              account and plan screens (future feature, switched off)
    blog/                 PostCard
    icons/                icon registry (lucide-react) and ToolIcon
    ads/AdSlot.tsx        the only place AdSense code lives
    seo/JsonLd.tsx        structured data
    ToolRenderer.tsx      maps tool slugs to code-split client components
  tools/<tool>/           meta.ts (page copy), Component.tsx ('use client'), logic.ts, logic.test.ts
  data/                   tools.ts (registry), categories.ts, posts.ts, regions.ts, search-index.ts, types.ts
  lib/                    seo.ts, theme.ts, reading-time.ts, search/, directory/, personal/, account/
  config/site.ts          site name and URL, the AdSense and accounts switches
  content/blog/           MDX post bodies
public/                   ads.txt, _headers, favicons, og image, brand/ logo files
scripts/brand/            logo generator: geometry.mjs (shapes), build.mjs (writes the SVGs)
```

## Adding a tool

See [CLAUDE.md](CLAUDE.md#adding-a-tool): one folder in `src/tools` (with its `meta.ts`), one import in `src/data/tools.ts`, one line in `ToolRenderer.tsx`. Pages, the sitemap, listings, the Tools menu, search and structured data pick it up automatically.

## Design system

- **Tokens** live in `src/app/globals.css`, as semantic names such as `surface`, `fg-muted`, `line`, `primary` and `rounded-card`, defined once for light and once for dark. Components use only these, so both themes stay in step. The brand colours are indigo `#4F46E5`, amber `#FBBF24` and ink `#0F172A`.
- **Themes:** light, dark or system. The choice is saved in the browser, and a small script in `<head>` applies it before the first paint, so pages never flash the wrong theme.
- **Type:** Plus Jakarta Sans for headings (`font-display`) and Inter for text (`font-sans`), loaded with `next/font`.
- **Components:** primitives in `src/components/ui/`. Icons come from lucide-react through `src/components/icons/registry.ts`, so tool and category data name an icon by key.

## Search

`/search-index.json` lists every tool, category and guide. It is written at build time by `src/app/search-index.json/route.ts`. The search palette loads it the first time it opens, and the home page's favourites and recent lists use it to look up tools. Searching happens in the browser, so no query leaves the page.

## Saved in your browser

Nothing is stored on a server. A few things are kept in `localStorage`:

| Key                                                   | What                                                    |
| ----------------------------------------------------- | ------------------------------------------------------- |
| `toolyana:theme`                                      | Theme choice: `light`, `dark`, or `system` when missing |
| `toolyana:favourites`                                 | Starred tools, up to 50                                 |
| `toolyana:recent`                                     | Recently used tools, up to 8                            |
| `toolyana:preview-session`, `toolyana:default-region` | Accounts preview only (see below)                       |

If storage is blocked, the tools still work: favourites and recent tools just aren't saved, and the theme follows the system setting.

## Accounts and plans (future)

Sign-in, a dashboard and a Pro plan are planned but not live. They are switched off by `NEXT_PUBLIC_ACCOUNTS_MODE`:

- **Unset or `off`** (production): the account URLs show the "Page not found" page (noindex), nothing links to them, they stay out of the sitemap, and no public page loads their code.
- **`preview`**: the screens turn on with sample data kept in your browser, behind a "Preview mode" banner. There is no real sign-in and nothing is sent anywhere.

To try it locally: `NEXT_PUBLIC_ACCOUNTS_MODE=preview npm run dev`. For a static preview build, run `NEXT_PUBLIC_ACCOUNTS_MODE=preview npm run build`, then `npm start`. Never set it in the Cloudflare Pages production environment.

When accounts launch, a real provider implements `AuthAdapter` (`src/lib/account/adapter.ts`) and replaces the preview adapter in `src/components/account/AccountProvider.tsx`.

## Deploying to Cloudflare Pages

**Option A, Git integration (recommended):** Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick this repo.
Framework preset: Next.js (Static HTML Export). Build command `npm run build`, output directory `out`, environment variable `NODE_VERSION=22`.

**Option B, CLI:** `npx wrangler login` then `npm run deploy`.

Then add the custom domain `toolyana.com` in the Pages project.

## Turning on AdSense

1. Apply at adsense.google.com once the site has ~15–20 useful pages and real traffic.
2. After approval set `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX` in Cloudflare Pages environment variables.
3. Put your publisher id in `public/ads.txt` and uncomment the line.
4. Replace the `slot` ids used in `src/app/tools/[slug]/page.tsx` and `src/app/blog/[slug]/page.tsx` with real ad unit ids.
5. Set up Google's certified CMP (Privacy & messaging) for EEA/UK visitors.

## Claude Code setup

This repo ships project config for Claude Code, so everyone who opens it gets the same kits:

| Kit                                                                          | What it adds                                     | Where                          |
| ---------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------ |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill)     | UI/UX design skill                               | `.claude/settings.json` plugin |
| [Superpowers](https://github.com/obra/superpowers)                           | Brainstorm → plan → TDD → review workflow skills | `.claude/settings.json` plugin |
| [Everything Claude Code](https://github.com/affaan-m/everything-claude-code) | Agents, skills, hooks and commands               | `.claude/settings.json` plugin |
| [Context7](https://github.com/upstash/context7)                              | Up-to-date library docs                          | `.mcp.json`                    |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp)                | Real browser testing                             | `.mcp.json`                    |

When you open the folder in Claude Code and trust it, it offers to install the three plugins from their marketplaces. If it does not, run:

```
/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill
/plugin marketplace add obra/superpowers-marketplace
/plugin marketplace add affaan-m/everything-claude-code
/plugin install ui-ux-pro-max@ui-ux-pro-max-skill
/plugin install superpowers@superpowers-marketplace
/plugin install ecc@ecc
```

Optional: get a free key at context7.com for higher limits and run
`claude mcp add --scope user --transport http context7 https://mcp.context7.com/mcp --header "Authorization: Bearer <key>"`.
Playwright MCP needs browsers once: `npx playwright install chromium`.
