# Toolyana platform redesign: QA report

Branch `redesign/platform-ui` · 23 December 2026
Design doc: `docs/superpowers/specs/2026-12-22-platform-redesign-design.md` · Plan: `docs/superpowers/plans/2026-12-22-platform-redesign.md`

## Summary

Every page is rebuilt on one design system with light and dark themes. The site gains:

- a header Tools menu;
- site-wide search;
- a filterable all-tools directory;
- favourites and recently used tools;
- a switched-off foundation for accounts and a Pro plan.

URLs, SEO tags, structured data, ad slots and tool results are unchanged, checked page by page against a build of `main`. All checks pass. The QA pass and the final code review found five problems, all now fixed (see [Fixed in this pass](#fixed-in-this-pass)).

| Check                                             | Result                                   |
| ------------------------------------------------- | ---------------------------------------- |
| Unit tests                                        | 86 of 86 pass                            |
| Lint, typecheck, build                            | pass (25 pages)                          |
| SEO compared with `main`                          | identical, apart from 2 intended changes |
| Browser matrix: 15 pages × 4 widths × 2 themes    | 120 of 120 clean                         |
| Keyboard focus: 5 pages × 2 widths × 2 themes     | 20 of 20 clean                           |
| Accounts preview: 7 screens × 4 widths × 2 themes | 56 of 56 clean                           |

## What changed, by design-doc section

**§7–8 Visual direction and design system**

- Tokens in `src/app/globals.css`: colours for light and dark, radii, shadows and motion. The brand indigo, amber and ink are unchanged.
- Light, dark or system theme, applied before the first paint so pages never flash. It can be changed from the header and the footer.
- Plus Jakarta Sans for headings, Inter for text.
- Shared components in `src/components/ui/`, icons from lucide through one registry, and a dark version of the logo.

**§10 Tool registry**

- Each tool's page copy now lives in its own folder (`src/tools/<name>/meta.ts`), copied word for word. Adding a tool takes one folder, one import and one line (see CLAUDE.md).
- A test checks every tool's slug, category, icon, dates, steps and FAQs.

**§6.2 Navigation**

- Header: Tools menu (categories, popular tools, browse all), Blog, search and theme toggle. Phones get a drawer menu.
- Footer: tool categories, resources, legal pages, the studio card and the theme switcher.

**§11 Search**

- A search palette opens from the header, the home page search box, ⌘K or Ctrl+K, or `/`.
- It finds tools, categories and guides, and copes with capitals, accents and punctuation.
- It searches a small index built with the site (`/search-index.json`), so nothing typed leaves the browser.

**§12 Favourites and recent**

- Visitors can star tools on cards and tool pages.
- Starred and recently used tools appear on the home page, in the directory's Favourites filter and in the search palette.
- They're kept only in the visitor's browser.

**§9 Pages**

- **Home:** search, popular picks ("Jump back in" for returning visitors), a trust strip, popular tools, favourites (once some are starred), categories and the latest guides.
- **All tools (`/tools/`):** search, category chips, region filter and sort, all kept in the URL so a filtered view can be shared.
- **Category pages.**
- **Tool pages:** the tool comes first, with Save and Share, then the disclaimer, about, how-to, FAQs and related tools.
- **Blog:** an index, and posts with reading time and a link to the matching tool.
- **Other pages:**
  - About, Contact and Terms;
  - Privacy, with a new "Saved on your device" section;
  - a 404 page with search and popular tools.

**§13 Accounts and plans (switched off)**

- Screens for pricing, sign in, sign up, dashboard, settings and billing, with plan, usage and upgrade components.
- They run only in a preview build (`NEXT_PUBLIC_ACCOUNTS_MODE=preview`), on sample data kept in the browser. The live build shows them nowhere (see [Known limits](#known-limits) for what their URLs show).

**Docs:** CLAUDE.md and README cover the design system, the registry, what's stored in the browser and the accounts switch.

There is one new dependency, `lucide-react`. The tool calculation code and its 14 tests are byte-identical to `main`.

## Test results

### Gates

| Check                   | Result                                                                                                       |
| ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Unit tests (`npm test`) | 86 pass in 16 files: the 14 original tool tests, unchanged, plus 72 new                                      |
| Lint                    | pass                                                                                                         |
| Typecheck               | pass                                                                                                         |
| Build                   | pass, 25 pages: `main`'s 18, `search-index.json`, and the 6 account URLs (not-found pages in the live build) |

### SEO compared with `main`

I built `main` (7f53fa3) and this branch, then compared every page's head tags and structured data.

- **Identical on all 17 shared pages:**
  - titles, meta descriptions, canonical URLs and robots tags;
  - Open Graph and Twitter tags, icons and `lang`;
  - every JSON-LD block: the tool pages' WebApplication, HowTo, FAQPage and BreadcrumbList, the home page's WebSite and Organization, and the post's Article and BreadcrumbList.
- **Byte-identical files:** `sitemap.xml`, `robots.txt`, `ads.txt` and `_headers`.
- **Intended differences:**
  - The `theme-color` tag is now a light and dark pair (`#ffffff`, `#0f172a`) instead of one indigo value.
  - Category headings lost their emoji ("🧮 Tax & Salary Calculators" is now "Tax & Salary Calculators").
- **Ad slots:** same ids and same positions. `AdSlot.tsx` changed only its colours. On large screens the sidebar slot now stays in view while scrolling.

### Browser matrix

These checks ran on the production build, served the way Cloudflare Pages serves it, in Chromium (Playwright). The matrix covered 15 pages:

- home and all tools;
- the three categories and the three tool pages;
- the blog and the post;
- about, contact, privacy and terms;
- an unknown URL.

Each page loaded at 390, 768, 1024 and 1440px wide, in light and dark: 120 loads in all.

| Check                           | Result                                                                               |
| ------------------------------- | ------------------------------------------------------------------------------------ |
| No horizontal scroll            | 120 of 120                                                                           |
| Exactly one h1                  | 120 of 120                                                                           |
| Theme applied                   | 120 of 120                                                                           |
| No console errors               | 120 of 120 (only the unknown URL's own 404 is logged)                                |
| No failed requests              | 120 of 120 (apart from link prefetches cut off when the test moved to the next page) |
| Tool visible on a 390×844 phone | yes: first input at 539px (tips), 507px (pay commission), 425px (image resizer)      |

**Keyboard.** The check covered home, all tools, two tool pages and the post, at 390 and 1440px in both themes, with 30 Tab presses and 12 Shift+Tab presses on each.

- Every stop shows focus: a 2px ring, or an indigo border plus a soft ring on form fields.
- No stop is hidden under the header.
- The first stop is "Skip to content".

**Accounts preview.** I built the site once with the switch on, then rebuilt it without. The screens checked were:

- pricing, sign in and sign up;
- the signed-out account page;
- after signing in through the form: dashboard, settings and billing.

That's 7 screens × 4 widths × 2 themes, 56 loads in all. None scrolled sideways. Each had one h1, the preview banner and `noindex`. There were no console errors.

**Earlier in the build** the browser checks also covered:

- keyboard use of the search palette, Tools menu and drawer;
- directory filters and their URLs;
- favourites surviving a reload;
- the three tools' default results (their calculation code is unchanged).

### Fixed in this pass

1. **Dark theme: form fields had no focus ring.** The dark "no shadow" value was `none`, which invalidates the combined shadow-and-ring style. It's now `0 0 #0000`, and a unit test guards it.
2. **Shift+Tab could hide the focused element under the sticky header**, failing WCAG 2.2's "focus not obscured". Pages now keep 80px clear at the top for focus and for links to a section.
3. **Tool pages had no gap above the content with ads off**, as on the live site today. The about section sat right against the tool or disclaimer; in development the ad placeholder had hidden this. The content now has its own 48px gap.

Found in the final code review:

4. **Un-starring a card in a favourites list lost the keyboard focus.** This affected the home favourites and the directory's Favourites filter: the card disappeared, and focus fell back to the top of the page. Focus now moves to the next star, or to a nearby heading or the Favourites chip when the list empties. A unit test covers the choice of neighbour.
5. **The image resizer had an invisible Tab stop**: its hidden file input. Once an image was chosen, the drop zone was also only announced as "Selected image preview". The input is now skipped, and the drop zone is named "Choose a different image", with the file's name and size read after it.

## Known limits

- **Account URLs in the live build** show the "Page not found" screen with `noindex`, but these quirks remain:
  - They answer with HTTP 200, because static hosting serves the file.
  - Once the page loads, the tab title changes to the hidden page's own title, such as "Billing | Toolyana".
  - Their code ships in their own files, though no public page loads it.

  Nothing links to these URLs and they aren't in the sitemap.

- **Link prefetching:** Next.js fetches the pages behind visible links ahead of a click. On a phone, the home page fetches 4 tool pages this way. This is the same as before the redesign.
- **Phone browser bar colour** (`theme-color`) follows the phone's light or dark setting, not a theme picked on the site, so the bar can mismatch the page.
- **Tested in Chromium only**, not Safari or Firefox. A quick look on an iPhone before merging is worthwhile.
- **Ads were tested switched off.** With AdSense on, the slots render the same markup as before, but nobody has seen the spacing with real ads yet.
- **"Popular" order** comes from a hand-set number per tool, since there are no analytics yet.
- **"New" badges** show on all three tools until the first build after 13 January 2027, because pages change only when the site is deployed.
- **PDF Tools has no tools yet.** It's left out of the menus and the home page, but `/category/pdf/` still exists, as before (`noindex`, with an empty state).
- **Unexplained navigation in development:** the dev server navigated to another page on its own twice. This never happened on the production build, checked idle for 30 seconds on the home page and 20 on a tool page.

## Switching on accounts later

The screens and the connection points exist. Going live needs providers and a few switches:

1. **Choose providers.** The site is a static export with no server, so sign-in needs a hosted auth service with a browser SDK, and Pro needs hosted checkout. The alternative is Cloudflare Pages Functions, but that would change the site's "static export only" rule.
2. **Write the adapter.** Implement `AuthAdapter` (`src/lib/account/adapter.ts`) in one file. Then swap it for `previewAdapter` on the `adapter` line in `src/components/account/AccountProvider.tsx`. Add an `updateProfile` method if profile edits are wanted; the settings fields stay disabled until then.
3. **Add a live mode.** `NEXT_PUBLIC_ACCOUNTS_MODE` only knows `off` and `preview`. Add a third value, such as `on`, in:
   - `src/config/site.ts`
   - `next.config.ts`
   - `src/components/account/lazy.ts`

   Then show `PreviewBanner` only in preview mode (`src/app/layout.tsx`).

4. **Set plans and prices.** Put Pro's prices in `src/lib/account/plans.ts`, and replace the disabled "Coming soon" button in `PlanCard.tsx` with checkout.
5. **Gate Pro tools.** Mark them `tier: 'pro'` in their `meta.ts`; `canUseTool` and `UpgradePrompt` are ready for them.
6. **Before launch:**
   - Let search engines index the pricing page: remove its `noindex` and add it to the sitemap.
   - Update the privacy policy to cover account data.
   - Set the variable in Cloudflare Pages.
