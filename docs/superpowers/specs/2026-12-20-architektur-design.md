# Architecture and offline operation

[Product design](2026-12-20-kurzblatt-design.md) · P03–P07, P09

## System boundaries

| Component | Responsibility | Must work without |
| --- | --- | --- |
| Source adapter | Convert approved inputs into attribution records and statements | Access to the website or personal preferences |
| Language service | Convert verified statements and level profiles into structured draft texts | Repository write permissions or browser access |
| Content validation | Check data contracts, cross-references and editorial rules | AI service availability during a normal build |
| Page generation | Read and sort Markdown, then emit complete HTML pages, indexes and an offline resource list | A running application server |
| Reading controls | Show fixed levels and manage navigation, vocabulary, audio and appearance in the browser | Sign-in or a network connection for texts already loaded |
| Offline management | Make the last fully prepared edition available locally | Access to storage belonging to other projects |

Data moves through three stages. The editorial process supplies versioned Markdown files. The build generates static pages and a list of required resources per edition. The browser stores only personal preferences, reading progress, copies of saved words and the offline package. Rebuilding the same content must trigger no new model requests or editorial timestamps.

## Tool choices

- Use Astro in static mode with [Content Collections](https://docs.astro.build/en/guides/content-collections/) and Zod for validated content. Use strict TypeScript for browser features and the independent generation process. Use Tailwind CSS for shared design values. Embed only the Lucide icons in use.
- Start with HTML. The MVP has no React, global state container, running backend, dedicated database server or CMS. Favor native dialogs, links and forms. Avoid importing a large library for individual controls.
- Use an LTS release of Node.js supported by the selected tools and pnpm with a committed lockfile. Check stable, mutually compatible versions before setup and record exact versions. Prevent uncontrolled upgrades during daily generation.
- Use Biome for supported formats. Check Astro-specific syntax and types separately. Use Vitest for rules and Playwright for end-to-end reading flows. Review dependency changes separately from daily news.
- Isolate the AI provider behind a small interface for inputs, responses, usage and errors. The first trial uses Workers AI. A simulated provider must support all local content checks without secrets.

## Pages and scaling

Use https://bnacar.dev as the base address and `/kurzblatt/` as the project path. Derive all internal links, styles, icons, canonical URLs, manifest and worker paths from them. Set no separate CNAME for the project. Test the project path during the trial build for [Astro deployment to Pages](https://docs.astro.build/en/guides/deploy/github/). The home page, direct deep links and reloads must work without redirect rules.

Each article page contains one text and its vocabulary data. Without JavaScript, the text, fixed level label, sources, word list and standard navigation links remain accessible. Keep the full archive file off the home page. Year and month indexes contain only their respective references. Use one canonical link per story without a level parameter. Dates, page titles and summaries are in German. A static error page links back to the home page.

At 365 regular editions per year, the site generates 1,825 article files with 730 A2 stories, 730 B1 stories and 365 B2 stories. Measure generated HTML size, dictionary entries, file count, build time and Git history separately. Test simulated one-year and five-year collections. When approaching hosting limits, reduce duplicate data and unnecessary pages first. Preserve permanent links.

## Installation and updates

The manifest specifies “kurzblatt.” as the name, de as the language, suitable background and theme colors and local 192 px and 512 px app icons. Start URL, identity and scope point to the project. Prefer a standalone window. Never prompt for installation before reading. In settings, show “Installieren” on supported devices. Elsewhere, offer appropriate German instructions or omit the button.

Place the service worker under the project path. Handle only read requests to the project’s own resources under that path. Leave external sources, main-site requests and unrelated cache names alone. Projects on the same domain share storage. Prefixes provide organization without a confidentiality boundary. Before release, check whether a parent worker already affects the project page.

### Complete package

Include the entry page, day overview, all stories from the latest edition with their assigned level and vocabulary explanations, the empty page shell for saved words, the offline notice, required fonts, icons, scripts and styles. Exclude audio files, external source pages and older articles. The version identifier accounts for the date, corrections and dependencies. A new date alone is insufficient.

1. Allow immediate reading on the first online visit. Fetch the resource list in the background and build a new package separately from the active one.
2. Accept only successful responses from the expected origin and path. Verify completeness and version consistency for every required file. Only then show “Offline verfügbar” with the date.
3. Switch only when the package is complete. Older open pages may retain their required files until the switch. Keep the active package intact if a download stops. Clean up abandoned intermediate data selectively.
4. Prefer the current navigation page online. When offline or after a short timeout, show the matching local page and “Offline · Ausgabe vom …”. Map URLs with level parameters to the same saved article. Never serve a different article for an unknown link.
5. Offer a new edition when connectivity returns. Avoid interrupting an active reading session. Once the new edition is ready and open pages have switched, remove old packages. Prioritize confirmed withdrawals on the next connection.
6. On storage failure show “Offline-Speichern ist nicht möglich.” Keep the online view usable. A first visit without connectivity cannot guarantee content.

| Situation | Expected outcome |
| --- | --- |
| Device offline, current article saved | Text, level label, explanations and navigation work. |
| Historical link without a saved copy | Show “Diese Nachricht ist offline nicht verfügbar.” with a link to the saved edition. |
| Source link without connectivity | The publisher and reference remain readable. External retrieval requires a connection. |
| No local voice | Reading functions remain available. Never silently substitute a network voice. |
| Device evicts the cache | Correct the availability indicator after checking. Rebuild the package on the next online visit. |
| Same-day update | Show the corrected version after a successful package switch. Preserve personal vocabulary. |
