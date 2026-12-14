# Toolyana

Free, fast and private online tools: tax and salary calculators, image tools and PDF tools. Live at [toolyana.com](https://toolyana.com).

**Stack:** Astro 7 · React 19 islands · TypeScript (strict) · Tailwind CSS v4 · MDX blog · Sitemap · Cloudflare Pages

## Tools included
| Tool | Path | Market |
| --- | --- | --- |
| No Tax on Tips & Overtime Calculator | `/tools/no-tax-on-tips-overtime-calculator` | US |
| 8th Pay Commission Salary Calculator | `/tools/8th-pay-commission-salary-calculator` | India |
| Image Resizer (JPG/PNG/WebP, in-browser) | `/tools/image-resizer` | Global |

## Getting started
```bash
npm install
npm run dev        # http://localhost:4321
npm test           # unit tests for tool logic
npm run build      # type check + production build into dist/
```

## Project structure
```
src/
  components/
    layout/        Header, Footer, Breadcrumbs
    ads/           AdSlot.astro (the only place AdSense code lives)
    seo/           SEO.astro (meta, Open Graph, JSON-LD)
    ui/            shared React form fields
    ToolRenderer.astro   maps tool slugs to React islands
  tools/<tool>/    Component.tsx, logic.ts, logic.test.ts
  data/            tools.ts (registry), categories.ts
  layouts/         BaseLayout, ToolLayout, PageLayout
  pages/           index, tools/[slug], category/[cat], blog, about, privacy, terms, contact, 404
  content/blog/    MDX posts
public/            ads.txt, robots.txt, _headers, favicon, og image
```

## Adding a tool
See [CLAUDE.md](CLAUDE.md#adding-a-tool): one folder in `src/tools`, one entry in `src/data/tools.ts`, one line in `ToolRenderer.astro`.

## Deploying to Cloudflare Pages
**Option A, Git integration (recommended):** Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → pick this repo.
Build command `npm run build`, output directory `dist`, environment variable `NODE_VERSION=22`.

**Option B, CLI:** `npx wrangler login` then `npm run deploy`.

Then add the custom domain `toolyana.com` in the Pages project.

## Turning on AdSense
1. Apply at adsense.google.com once the site has ~15–20 useful pages and real traffic.
2. After approval set `PUBLIC_ADSENSE_CLIENT=ca-pub-XXXXXXXXXXXXXXXX` in Cloudflare Pages environment variables.
3. Put your publisher id in `public/ads.txt` and uncomment the line.
4. Replace the `slot` ids used in `ToolLayout.astro` and the blog page with real ad unit ids.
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
