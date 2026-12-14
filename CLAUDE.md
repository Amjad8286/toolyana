# Toolyana

Free online tools site (toolyana.com) monetised with Google AdSense. Astro 7 static site, React 19 islands, TypeScript strict, Tailwind v4, deployed to Cloudflare Pages.

## Commands
- `npm run dev` – local dev at http://localhost:4321
- `npm run build` – `astro check` + production build into `dist/` (must pass before every commit)
- `npm test` – Vitest unit tests for tool logic (`src/tools/**/logic.test.ts`)
- `npm run deploy` – build and deploy with Wrangler (needs `wrangler login`)

## Adding a tool
1. Create `src/tools/<name>/` with `logic.ts` (pure functions), `logic.test.ts` and a React component.
2. Add an entry to `src/data/tools.ts` (slug, SEO title ≤60 chars, description 140–160 chars, intro, howTo, FAQs, updated date).
3. Register the component in `src/components/ToolRenderer.astro`.
Pages, sitemap, category listings, related tools and JSON-LD (WebApplication, HowTo, FAQPage, BreadcrumbList) are generated automatically.

## Rules
- Tools run 100% in the browser. Never upload user files or send entered values anywhere.
- Keep calculation logic out of components, in `logic.ts`, with tests.
- Calculators with legal or tax rules: cite the official source, set `updated`, and add a `disclaimer`.
- All AdSense markup goes through `src/components/ads/AdSlot.astro`; ads stay off until `PUBLIC_ADSENSE_CLIENT` is set.
- Use Context7 for up-to-date library docs (Astro, React, Tailwind) and the Playwright MCP to check pages in a real browser.
- Use the UI UX Pro Max skill for UI work and keep the existing brand colours in `src/styles/global.css`.
