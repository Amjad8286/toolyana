# Next tools: decisions made while building

What the roadmap left open, and what was decided. “Cost” says what is lost, or what goes wrong if the decision was the wrong one; no cost is given where none is known. The plans in this folder have the reasons in full.

## Phase 1: US tax season calculators

- New tools start with popularity 9, below the six popular ones, until there is data. Cost: they don't show among the popular tools.
- The senior deduction asks for a Social Security number per person, as a tick, because the law does. Cost: one more question.
- The Trump Account page asks for birth years, not dates.
- It has a field for inflation, so that the result can also be read in today's money.
- It counts money as paid in at the end of each year. Cost: slightly low for people who pay in early in the year.
- One field takes a one-time gift from a charity or state. Cost: several gifts have to be added up.
- It opens with a 7% return and shows 3 points either side. Cost: an assumption, which the page says.

## Phase 2: India income tax and gratuity

- An unused basic exemption comes off the gains that make the tax lowest first. Cost if wrong: tax too low for some people with gains.
- Where the income stands at a surcharge threshold, marginal relief keeps the gains and lowers the other income, as the Act doesn't say. Cost if wrong: small differences just above ₹50 lakh and the other thresholds.
- The income tax page is for residents only. Cost: none, the page says so.
- A fixed term's gratuity follows rule 33, and after a death it is worked out by the month; where the other reading gives more, the page shows it too. Cost if wrong: the other figure is on the page.
- Earlier tax-free gratuity lowers the limit only for gratuity outside the law (section 19(1), Sl. 6). Cost if wrong: tax too low for someone with two large gratuities.
- `Step` type moved from UsTax.tsx to Shell.tsx, as the India pages need it too — no behaviour change.
- MoreOptions gained a `problem` badge ("Needs fixing") — the income tax page has four closed sections that can hide an error — used on the new pages only; older calculators unchanged. Cost if wrong: small.
- Exactly six extra months don't count for a fixed term either (the Code says "in excess of six months"; rule 33 is unclear), and the pro rata amount is shown beside it. Cost if wrong: a fixed-term worker with exactly six extra months sees the lower figure first.
- The income tax page takes the employer's NPS as entered (it doesn't ask for basic pay); the 14%/10% limits are only in the hint. Cost if wrong: old-regime tax slightly low for private employers above 10%.
- A fixed term under one year shows no pro rata alternative, as rule 33 plainly needs a year; a disability on a fixed term does. Cost if wrong: small.
- The 240-day reading of the fifth year is shown as a note, not counted (High Courts of Madras, Kerala, Delhi per LiveLaw, July 2025; Supreme Court open). Cost if wrong: none, both figures are on the page.
- FAQs cut to 7 on both India pages (the site's own test allows 5 to 7).
- Salary page's disclaimer now says Form 130 (earlier Form 16), and its "Not covered" note links to both new pages.

## Phase 3: PDF engine, Merge, Split, JPG to PDF

- Files with owner limits but no password are used, with a note — bank statements are often like this. Cost if wrong: someone uses a file its author limited; the note tells them not to.
- Liberation Sans (GPL) left out of PDF.js's files, as the licence rule says MIT/BSD/ISC/Apache only. Cost if wrong: previews of non-embedded Arial/Helvetica text use the device's font.
- "image size" pages are the image's shape with the long side at most A4's — a page per pixel size would make a PDF whose pages jump in size. Cost if wrong: no way to get an exact pixel-size page.
- Form fields stay fillable (rebuilt), not flattened; signatures become a plain stamp. Cost if wrong: small.
- Layer groups are listed flat, without headings or "choose one" groups: simpler, and headings could name other pages. Costs: a nested list in the reader's layer panel.
- Tags for screen readers aren't kept (as planned); FAQ says so.
- Own PDF writer (write.ts) instead of pdf-lib's save, which is quadratic in objects. Cost if wrong: a writer bug; checked with qpdf, PDF.js and pikepdf.
- New files use compressed object streams, pages kept in plain sight (some scanners and mail filters look for them). Cost: a few KB.
- Small pictures aren't enlarged past 1 pixel = 1 point. Cost: a small icon sits small on an A4 page.
- A picture's JFIF thumbnail, EXIF, notes and trailing data are left out, its colour profile kept. Cost: camera details are lost, which is the point.
- Worker plumbing and unload warning shared with the image tools, so image engine and store changed too. Cost: image tools need the full browser suite again.
- A password that opens one file is tried on the other locked files. Cost: none seen, never leaves memory.
- Drag grip is for pointers only; the up/down buttons take Enter, arrow keys, Home, End: fewer Tab stops. Cost: keyboard users don't get the grip.
- One whole PDF alone can't be merged ("Add another PDF to merge."); some of its pages can.
- Files and options can't be changed while a run works (Cancel first). Cost: small.
- Starting paper is Letter only where people use it (CLDR list) and, for US English browsers, only if the clock is American: many Indian visitors have US English browsers. Cost: one click.
- Images a PDF can't hold are saved as JPG at 92% (WebP, AVIF, HEIC) or PNG (GIF, BMP, SVG), see-through parts on white. Cost: a lossless WebP loses a trace of quality.
- New colour token `paper` (white in both themes) for page sheets.
- Results keep the height the files had (up to a window), so nothing below jumps; leaves a blank area under short results. Cost: looks.
- A file added twice counts as one source, compared byte by byte. Cost: a moment for large files.
- A "split" that would only copy the whole PDF isn't offered.
- One-file tools have no "Clear all" beside the row's ×.
- Results listed 100 at a time ("Show more"). Cost: one click for thousands of files.
- Several images give "images.pdf"; one gives its own name.
- "Make a PDF" comes last under "Continue with".
- Page cells are named by their visible words ("Page 5 PDF 2"), no separate label.
- StickyActions (measured phone bar) only in the PDF tools; the image tools keep the fixed room. Cost: none seen.

## Phase 4: PDF to JPG, Compress PDF

- PDF pages are drawn on the page, not in PDF.js's new drawing worker. Cost: a slow page can make scrolling choppy while pages are saved.
- A hidden tab goes on: we hand PDF.js its next step ourselves. Cost: none seen; relies on PDF.js calling requestAnimationFrame straight from onContinue (tested).
- MozJPEG for all pictures in Compress PDF, through the image engine. Cost: about 0.2 s a scanned page.
- Pictures in printing inks (CMYK) keep their inks: PDF.js's decoder + a small JPG writer of our own. Cost if wrong: ~200 lines to look after; a fault would show in print brochures. Checked with three other decoders.
- Replaced only if at least 10% smaller (JPG) or half (lossless); file kept as it was if not 2% smaller. Cost: a few percent left on the table.
- PDF to JPG saves a page once even if typed twice, in page order.
- PDF to JPG's ZIP and names: report-page-03.jpg, report.jpg for one page, report-images.zip.
- Resolutions 72/150/300, 150 to start; JPG at 92%. Cost: no 600 DPI.
- Compressing is one request with a line back to the page (MessagePort): the PDF worker unpacks a few pictures at a time and asks the page's image engine to shrink each: instead of the plan's two requests, which would hold every unpacked picture in memory and open the file twice. Cost if wrong: a little more plumbing.
- Ink JPGs are always written the Adobe way (marker, brightness + colour), whatever the original: every PDF reader must follow the marker, and it is much smaller. Cost: none seen (Pillow, sharp, sips, PDF.js agree).
- Compress PDF packs pages too: Merge and Split keep them in plain sight for upload forms that look there. Cost: a form that reads page counts naively may miss them.
- PDF/A-1 files get the plain old form; not checked with a validator, so the page claims nothing about PDF/A. Cost: small.
- If part of a file can't be read, everything is kept, as that part may point anywhere. Cost: less saved.
- Document-wide signature entries (Perms, DSS) always go; fields' stamps stay. Cost: none, the signature is void anyway.
- Pictures under 4 KB are neither tried nor counted. Cost: a few KB.
- Looks under 1 KB aren't shared (empty form fields' looks). Cost: a few KB.
- Pictures in one named ink are saved as grey JPGs, 16-bit ones as 8-bit. Cost: none visible.
- Data that is packed already is packed again at the best level, and kept if smaller. Cost: time.
- The compact writer serves all PDF tools. Cost if wrong: a writer bug hits four tools; checked with qpdf, PDF.js, pikepdf, macOS.
- The tool hands the picture shrinker to the PDF engine, so Merge and Split don't load the image engine.
- If MozJPEG or the ink decoder can't load, the run stops and says so, rather than leaving pictures large without a word. Cost: a CMYK file first met offline fails with that message.
- MozJPEG is loaded with the first file; the ink decoder (89 KB) only when a file needs it. Cost: as above.
- A picture this device can't open stays as it is. Cost: less saved.
- Largest unpacked picture 36 million pixels, 16 on phones. Cost: larger ones stay as they are.
- An unchanged file comes back byte for byte, under its own name, password included, also in the ZIP.
- A reason is shown when nothing or under 10% was saved.
- One failing file stops the whole run and is named, as in the other tools. Cost: a click to remove it.
- No target size ("under 200 KB") yet; the FAQ says what to do instead. Cost: an idea for later.

## Phase 5: QR codes and barcodes

- The encoder file is imported directly and under two names, version pinned: the package's entry brings fonts and all encoders. Cost if wrong: an update of bwip-js may need a new path.
- Digits drawn from Roboto's outlines: the package's font has no clear licence.
- Example code shown, fields empty, downloads off until something is typed. Cost: a click less for people who only look.
- Logo at most 22%; level M, H with a logo, L for long text. Cost: a larger logo isn't possible.
- Colour warnings never block; the fix is black on white where swapping doesn't help. Cost: a visitor can still save a poor code.
- PNG 300 DPI and SVG 5 cm wide, or the least print size.
- Barcodes black on white only. Cost: no coloured barcodes.
- Text heights 3 mm (ITF-14, GS1-128), 2.5 mm (Code 128), smaller where the bars are narrower.
- ITF-14's bars along top and bottom, 3 narrow bars thick.
- Barcode PNGs at 600 DPI or more with their real size. Cost: larger files.
- Code 128 sizes (0.19/0.25/1 mm, 15 mm high) and its 80 characters are ours. Cost: longer texts refused.
- A code that needs another beside it gets a note, not an error. Cost: a label may lack one.
- Separators count towards GS1-128's 48. Cost: none, as the standard has it.
- Numbers with zeros in front are the same number.
- A single 12-digit number that is a whole UPC-A is asked about; a list decides by all its lines. Cost: in a list of one or two, one in ten could be read the wrong way.
- List lines with several columns refused; 1,000 at most. Cost: longer lists in parts.
- Cartons down to 0.25 mm with a note.
- Files named after the code.
- Early typing is taken over by a hook.
- No WhatsApp or SMS types: the roadmap doesn't list them. Cost: a FAQ explains wa.me links.
- Popularity stays 9. Cost: they don't show among the popular tools.
- Mistakes show at the barcode field after 800 ms or on leaving.
- An open GS1 code shows help, not an error.
- Bars 5 to 150 mm high, drawn with the nearest.
- Each type keeps its own size.
- Several lines pasted into the single field become a list.
- In lists the "too wide" warning looks at the first barcode only, and notes on dates or own-use numbers aren't shown. Cost: a wide one further down goes unmentioned.
- 5 problem lines listed, then "And N more".
- ZIP named after the type; leaving the list while it works stops it.
- Own numbers advised to start with 04: by GS1's text.
- Home page title, hero line, site description, About and privacy texts name QR codes and barcodes. Cost: search engines see a new title.
- The phone bar's 24 px gap fixed for every calculator in the shared part.
- The ZIP code loads when the list opens; the logo picker keeps the focus. Cost: 3 KB more.
- Category search box says "Search in PDF Tools" instead of "Search pdf tools".

## Phase 6: 8th Pay Commission

- The stage follows from the dates in the entry (report, approval, rules) instead of being a field of its own: they can't disagree.
- The new matrix is keyed by today's levels and counts with the official factor only; other factors stay pay x factor. Cost if the levels are renumbered: the page shows today's level names.
- New pay is the first cell not below pay x factor, as in 2016; README says to check it against the report. Cost if the Commission changes it: a small code change.
- DA on the new pay stays one figure the visitor sets: the roadmap doesn't list it, and orders come only after the rules. Cost: arrears over several half-years after the rules need a per-month DA first; README says so.
- HRA known from the report replaces the visitor's choice, for every factor.
- New HRA counts in arrears from its own start date only.
- Pensioners have a factor of their own, or none.
- The official factor is always one of the three compared.
- The report being handed in but not published leaves the entry empty; README says what to write then.
- Today's tests of this calculator run with an empty entry for good, so they won't fail on the day; the browser tests' figures will need an update (README). Cost: some minutes on the day.

## Phase 7: Background remover

- The background remover is dropped, by the roadmap's own rule. Cost if wrong: no such tool until a better free model appears.

## Left for later

- The calculators from before this work don't show “Needs fixing” on a closed section that hides a mistake, and can miss text typed before the page's code has loaded.
- gpt-tokenizer (MIT, in the LLM cost calculator since before this work) isn't on the licences page.
- The salary calculator's note above ₹12 lakh and the help texts quote limits as text. The README's Budget steps say where.
- PDF to JPG's page dialog counts a page typed twice, though it is saved once.
- “EAN-13” can break at its hyphen in a narrow box.
- Ideas: a target size in Compress PDF, “Continue with” between the PDF tools, PNG barcodes in whole printer dots, WhatsApp and SMS QR codes, label sheets, a new order for “Popular tools”.
