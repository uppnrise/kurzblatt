# kurzblatt.

**Deutsch lernen. Auf Deutsch.**

Read one story, understand a word and stop whenever you like. Each complete edition has **five distinct stories**. Two are written at A2, two at B1 and one at B2. Each story has one fixed level, visible above its headline and in the daily archive. Definitions and example sentences stay in German, too.

**Manual editorial preview** · The preview uses two fictional German editions, including five articles for the latest day. Live generation and deployment are disabled. The sample texts are for learning and testing.

## Run locally

Use Node.js 24.18.0 and pnpm 11.9.0. From the repository root, run the following commands.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the local reader](http://127.0.0.1:4321/kurzblatt/) on the port shown by Astro. For offline reading, run `pnpm build` followed by `pnpm preview` instead. Use a separate port or browser profile for development to avoid an installed service worker controlling the development server.

## Review stories

Run `pnpm desk` to open a local review session at [127.0.0.1:4341](http://127.0.0.1:4341/). Edit the latest draft, check facts and vocabulary, save private notes and download checked Markdown. Use `pnpm desk --destatis --eurostat` for optional research with German press headlines and Eurostat data. See the [editorial instructions](docs/publication.md#local-editorial-desk) for scope and limits.

With two private draft trees, run `pnpm desk --compare` to [compare revisions](docs/publication.md#comparing-revised-drafts), review previous notes and inspect German style hints. Original decisions remain separate. The desk separates source fidelity, language and teaching quality. Required evidence checks block approval and export. Check dates, claims and examples even when all counts are zero. All publication decisions remain manual.

For a new private edition, see [daily draft review](docs/publication.md#daily-draft-review). Use `pnpm desk --daily` to review the latest unpublished edition under `.review/daily/` independently of earlier exercises. Use `pnpm desk --daily=YYYY-MM-DD` for an isolated review in `.review/issues/YYYY-MM-DD/` on port 4351.

## Draft from a notice

`pnpm draft <notices.md>` turns reviewed notices into drafts for the desk and `pnpm desk:drafts <folder>` opens them on port 4346. A notices file has one heading per story that starts with its level, for example `## B1 Kasse zieht um`, followed by the notice text. The generator extracts facts that quote the notice, writes the text, picks a headline and learning words and then checks every sentence against a quoted span of the notice. The result is a draft that always needs an editor. Measured on invented notices, none was publishable without edits, so treat it as a first draft. See [the trial notes](docs/editorial-trials.md) for the numbers.

The command calls Cloudflare Workers AI and spends Neurons of the free tier. Only send notices whose source allows processing by an AI service. Set `TRIAL_UTC` to today's UTC date and `TRIAL_REMAINING` to the whole Neurons left today from the dashboard. Every call is limited to 6,500 prompt bytes and 900 output tokens and reserves its worst case (450 Neurons) before it is sent. The run stops before a reservation would cross 80 percent of the day's figure. A reply without a usage figure or above the reservation stops the run and keeps the lock until you compare the ledger with the dashboard. A notice that cannot fit the prompt limit is refused before anything is spent. The ledger lives under `.review/trials/`, one run holds the lock at a time, and drafts stay under the ignored `.review/` folder. A resumed run keeps finished drafts and refuses a draft that belongs to another notice. Keep notices files under `.review/` too. Add `CF_ACCOUNT` and `WORKERS_AI_TOKEN` to `.env.local` and run `node --env-file=.env.local scripts/draft.ts <notices.md>`.

The desk shows the open points of the generator and its claim check next to each draft. Drafts cannot be exported as Markdown: they have no source record and no dictionary entries, so they must be promoted into a proper article first. The gate issues also go to `report.md` in the draft folder.

`pnpm promote <folder> <n1> --plan=<plan.json>` turns one draft that the desk has marked "Geprüft" into an article, dictionary entries and an edition file under `.review/issues/<date>/`, then loads that tree with the real loader in preview mode. The plan file holds what a generator cannot know: the source facts, and the part of speech and forms of every learning word. The source record `sources/<sourceId>.md` must already exist in the tree, created by whoever reviewed the rights. Nothing is guessed and nothing is published. See [promote a draft](docs/publication.md#promote-a-draft).

## Verify the app

| Command | Purpose |
| --- | --- |
| `pnpm check` | Check Astro templates and strict TypeScript |
| `pnpm test` | Validate editions, word references, date handling, generation rules and offline packages |
| `pnpm pipeline` | Run an isolated five-story simulation without credentials, network requests or archive changes |
| `pnpm build` | Generate static HTML and a versioned offline package |
| `pnpm e2e` | Run browser scenarios against the latest build on an isolated port, using Chrome (Chromium in CI), Firefox and WebKit. Install with `pnpm exec playwright install firefox webkit` alongside local Chrome |

Browser tests use the fictional dataset. Once production content exists, run `KURZBLATT_DEMO=1 pnpm build` before browser tests and rebuild normally before publishing. The reader loads from `tests/fixtures/demo/` only in demo mode or when `content/editions/` is absent.

## Release status

The [publication runbook](docs/publication.md) describes the source contract, pilot approval workflow and deployment gates. The production generator accepts reviewed structured facts and existing vocabulary and does not convert arbitrary news feeds into fact sheets. For single reviewed notices, `pnpm draft` produces desk drafts, which still need an editor, a source record, full front matter and a dictionary entry per learning word before they can become an edition. The headline and the learning words of a draft cannot be edited in the desk yet. Before a live pilot, verify source rights, prepare a real input adapter or editorial queue, check the free AI budget and replace preview-only operator information. Keep credentials outside Git. See the [measured results](docs/editorial-trials.md). The [local model trials](docs/publication.md#local-measured-trials) measure usage on fictional stories and test German vocabulary and review after drafting. Production costs, language-level accuracy, physical device installation and deployment remain unverified.

## Where to start

The [MVP design](docs/superpowers/specs/2026-12-20-kurzblatt-design.md) covers decisions, assumptions and release criteria. Each supporting document answers a specific question.

| Question | Document |
| --- | --- |
| How do readers use an edition? | [Reading, archive and vocabulary](docs/superpowers/specs/2026-12-20-leseerlebnis-design.md) |
| How do the three levels differ? | [Editorial and language guidelines](docs/superpowers/specs/2026-12-20-redaktion-design.md) |
| Which data do we keep? | [Markdown and data contracts](docs/superpowers/specs/2026-12-20-daten-design.md) |
| Which sources and costs are acceptable? | [Sources and operating limits](docs/superpowers/specs/2026-12-20-quellen-design.md) |
| How does an edition reach the archive? | [Generation and publication](docs/superpowers/specs/2026-12-20-publikation-design.md) |
| What works without a network connection? | [Architecture and offline operation](docs/superpowers/specs/2026-12-20-architektur-design.md) |
| How do we verify the result? | [Acceptance criteria and test cases](docs/superpowers/specs/2026-12-20-abnahme-design.md) |

## License

The [MIT license](LICENSE) covers the software. News articles, editions, source material and vocabulary entries, including fictional fixtures, are excluded. Check each item's attribution and license before reuse. Third-party dependencies and fonts retain their respective licenses.

### V11 dense administrative German

The [V11 trial](docs/editorial-trials.md#v11-dense-administrative-german-24-december-2026) gave one model five fictional official notices with exact dates, hours and exclusions. None of the five stories reached the word range and the human review found omitted facts, shifted boundaries and misleading headlines. The page also lists a hand-edited reference and a record of the defects. The desk now shows [coverage hints](docs/publication.md#coverage-hints-and-vocabulary-format) for dropped numbers, restrictions and boundaries. These hints are derived from the evidence, never block publication and cannot establish completeness. Dictionary entries can carry a short `senseLabel` for words with several senses. A later staged generator (facts, draft, headline, learning words, claim check) reached the word range in 7 of 10 and 3 of 5 invented notices, and none of the texts was publishable without edits (see [the trial notes](docs/editorial-trials.md)). No real edition has been approved and nothing is published.

### V10 sentence review experiment

The [claims trial](docs/publication.md#sentence-review) assigns a stable ID to each item in a fictional fact sheet. A correction can change only flagged sentences. The private German report shows the original evidence, sentence edits, warnings and vocabulary. The model and local rules can both miss mistakes. The publication workflow stays manual.

### V9 editorial review

[Compare a dated revision](docs/publication.md#v9-review) with `pnpm desk --daily=YYYY-MM-DD --compare`. The desk shows automatic checks, human review and source permissions separately. Editors can require specific learning words, official names and headline wording. Verified public contact details appear outside the reading passage.

The [field trial](docs/publication.md#local-measured-trials) measures five fictional stories before editing. It reports first-pass and retry outcomes separately. The notes variants separate the writer’s short fact lists from the reviewer’s full evidence and measure shared wording. See the [measurements](docs/editorial-trials.md) before running a new trial.

[V9.1](docs/publication.md#v91-review) adds sourced vocabulary, A2 reading hints and a visible contact section in Markdown exports. Compare V9 and V9.1 with `pnpm desk --daily=YYYY-MM-DD --compare --v9.1` on port 4355.
