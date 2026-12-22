# Toolyana

Free, fast and private online tools: tax and salary calculators, image tools and PDF tools. Live at [toolyana.com](https://toolyana.com).

**Stack:** Next.js 16 (App Router, static export) · React 19 · TypeScript (strict) · Tailwind CSS v4 · MDX blog · Cloudflare Pages

## Tools included
| Tool | Path | Market |
| --- | --- | --- |
| No Tax on Tips & Overtime Calculator | `/tools/no-tax-on-tips-overtime-calculator` | US |
| 8th Pay Commission Salary Calculator | `/tools/8th-pay-commission-salary-calculator` | India |
| Image Resizer (JPG/PNG/WebP, in-browser) | `/tools/image-resizer` | Global |

## Getting started
```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests for tool logic
npm run lint       # ESLint (next/core-web-vitals)
npm run typecheck  # TypeScript
npm run build      # static export into out/
npm start          # serve out/ locally
npm run brand      # regenerate the logo SVGs from scripts/brand/
```

## Project structure
```
src/
  app/                 Next.js App Router
    layout.tsx         header, footer, fonts, AdSense script (only when enabled)
    page.tsx           home
    tools/[slug]/      every tool page, generated from the registry
    category/[cat]/    category listings
    blog/[slug]/       MDX posts
    about, contact, privacy, terms, not-found
    sitemap.ts, robots.ts
  components/
    layout/            Header, Footer, Breadcrumbs
    ads/AdSlot.tsx     the only place AdSense code lives
    seo/JsonLd.tsx     structured data
    ui/fields.tsx      shared form fields
    ToolRenderer.tsx   maps tool slugs to code-split client components
  tools/<tool>/        Component.tsx ('use client'), logic.ts, logic.test.ts
  data/                tools.ts (registry), categories.ts, posts.ts
  content/blog/        MDX post bodies
  lib/seo.ts           pageMetadata(): title, canonical, Open Graph
public/                ads.txt, _headers, favicons, og image, brand/ logo files
scripts/brand/         logo generator: geometry.mjs (shapes), build.mjs (writes the SVGs)
```

## Adding a tool
See [CLAUDE.md](CLAUDE.md#adding-a-tool): one folder in `src/tools`, one entry in `src/data/tools.ts`, one line in `ToolRenderer.tsx`.

## Deploying to Cloudflare Pages
**Option A, Git integration (recommended):** Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick this repo.
Framework preset: Next.js (Static HTML Export). Build command `npm run build`, output directory `out`, environment variable `NODE_VERSION=22`.

**Option B, CLI:** `npx wrangler login` then `npm run deploy`.

Then add the custom domain `toolyana.com` in the Pages project.

## Turning on AdSense
1. Apply at adsense.google.com once the site has ~15–20 useful pages and real traffic.
2. After approval set `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX` in Cloudflare Pages environment variables.
3. Put your publisher id in `public/ads.txt` and uncomment the line.
4. Replace the `slot` ids used in `src/app/tools/[slug]/page.tsx` and the blog page with real ad unit ids.
5. Set up Google's certified CMP (Privacy & messaging) for EEA/UK visitors.

## Claude Code setup
This repo ships project config for Claude Code, so everyone who opens it gets the same kits:

| Kit | What it adds | Where |
| --- | --- | --- |
| [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) | UI/UX design skill | `.claude/settings.json` plugin |
| [Superpowers](https://github.com/obra/superpowers) | Brainstorm → plan → TDD → review workflow skills | `.claude/settings.json` plugin |
| [Everything Claude Code](https://github.com/affaan-m/everything-claude-code) | Agents, skills, hooks and commands | `.claude/settings.json` plugin |
| [Context7](https://github.com/upstash/context7) | Up-to-date library docs | `.mcp.json` |
| [Playwright MCP](https://github.com/microsoft/playwright-mcp) | Real browser testing | `.mcp.json` |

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
