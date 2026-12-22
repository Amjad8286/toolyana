# Toolyana

Free online tools site (toolyana.com) monetised with Google AdSense. Next.js 16 (App Router, static export to `out/`), React 19, TypeScript strict, Tailwind v4, MDX blog, deployed to Cloudflare Pages.

## Commands
- `npm run dev` – local dev at http://localhost:3000
- `npm run build` – static export into `out/` (must pass before every commit, with `npm run lint` and `npm run typecheck`)
- `npm test` – Vitest unit tests for tool logic (`src/tools/**/logic.test.ts`)
- `npm run deploy` – build and deploy with Wrangler (needs `wrangler login`)
- `npm run brand` – regenerate the logo SVGs in `public/brand/` and `public/favicon.svg` from `scripts/brand/geometry.mjs` (the PNG icons and OG image are re-exported separately)

## Adding a tool
1. Create `src/tools/<name>/` with `logic.ts` (pure functions), `logic.test.ts` and a React component.
2. Add an entry to `src/data/tools.ts` (slug, SEO title ≤60 chars, description 140–160 chars, intro, howTo, FAQs, updated date).
3. Register the component in `src/components/ToolRenderer.tsx` (tool components start with `'use client'`).
Pages, sitemap, category listings, related tools and JSON-LD (WebApplication, HowTo, FAQPage, BreadcrumbList) are generated automatically.

## Rules
- Tools run 100% in the browser. Never upload user files or send entered values anywhere.
- Keep calculation logic out of components, in `logic.ts`, with tests.
- Calculators with legal or tax rules: cite the official source, set `updated`, and add a `disclaimer`.
- All AdSense markup goes through `src/components/ads/AdSlot.tsx`; ads stay off until `NEXT_PUBLIC_ADSENSE_CLIENT` is set.
- Static export only: no API routes, server actions, middleware or `dynamicParams: true`. Dynamic routes need `generateStaticParams`.
- Use `pageMetadata()` from `src/lib/seo.ts` for every page's metadata, and `<JsonLd>` for structured data.
- Blog: add `src/content/blog/<slug>.mdx` and an entry in `src/data/posts.ts`.
- Use Context7 for up-to-date library docs (Next.js, React, Tailwind) and the Playwright MCP to check pages in a real browser.
- Use the UI UX Pro Max skill for UI work and keep the existing brand colours in `src/styles/global.css`.
