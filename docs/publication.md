# Publication runbook

**Launch is disabled.** No real collection, AI model, quota or legal clearance ships with the project. Local builds use fictional material from `tests/fixtures/demo` when production editions are absent. Pages requires an actual edition in `content/editions` and rejects the fictional source.

## Manual operation

Keep generation disabled while preparing editions by hand. A full edition contains five distinct events, each with a single text. Select two A2, two B1 and one B2 story. Give each article a top-level `level`, `factIds` and `terms` and exactly one matching Markdown heading. Use the local review instructions below. The provider settings are for a future trial.

## Rehearse locally

Run `pnpm pipeline` to replay the five fictional stories with a fixed Berlin clock, simulated rights renewal and synthetic cost units. The script rebuilds a temporary Markdown edition, reuses the dictionary, validates it, prints a report and removes the temporary directory. It does not call an API or update the archive. Run `pnpm exec vitest run tests/pipeline.test.ts` for adversarial cases and a second run through the production path with a mocked feed and model in an isolated checkout. Run `pnpm build` separately to test static site generation.

## Before launch

1. Complete [source review and three measured free-tier trials](superpowers/specs/2026-12-20-quellen-design.md) and record the [acceptance evidence](superpowers/specs/2026-12-20-abnahme-design.md). Confirm legal notices, contact, privacy, labeling, rights to all distribution channels, parent service worker scope, mobile quality and recovery on staging. Simulated costs cannot establish a free operating budget.
2. Create and track `content/{sources,editions,news,vocabulary}` including placeholders for empty directories. Put reviewed collection records in sources and approved reusable senses with examples in vocabulary. New definitions need editorial preparation. Use the [Markdown contract](superpowers/specs/2026-12-20-daten-design.md). Keep drafts and confidential material out of Git. A public PR is public distribution.
3. Protect main and both environments (`editorial` and `github-pages`). Require fresh approval after changes. Allow Actions to create PRs only when ready. Configure Pages for Actions at the project subpath with no CNAME. Verify the bot can integrate only the intended content. Keep `MODE=manual` if branch protections prevent safe direct integration.
4. Configure the following variables only after verification. The only provider secret is `WORKERS_AI_TOKEN` in the editorial environment. Use a scoped free-only account. No paid fallback or automatic plan upgrade is permitted.

| Setting | Meaning |
| --- | --- |
| `SITE_OPERATOR`, `SITE_CONTACT`, `SITE_PRIVACY` | Public German text for the operator, correction contact and hosting privacy notice. Release builds require all three. Review their content separately. |
| `LAUNCH=approved` | Enables generation on main. Leave unset until evidence is approved. |
| `PAGES_ENABLED=true` | Separately enables deployment of current main. |
| `MODE` | `pause` stops new runs and deployments. `manual` requires review. `automatic` still checks pilot eligibility. |
| `PILOT_START`, `CADENCE` | First production date in Berlin as YYYY-MM-DD. Default daily. Use `alternate` with a fixed start date to skip odd calendar offsets. |
| `PILOT_REVIEWED=true`, `CRITICAL=false` | Operator attestations of a reviewed pilot publication and no unresolved critical issue. Clear immediately if the evidence changes. |
| `CF_ACCOUNT`, `CF_MODEL` | Account ID and a verified Workers AI chat model of the form `@cf/vendor/model`. Confirm response format and usage reporting. |
| `QUOTA_DATE`, `FREE_REMAINING`, `CALL_CEILING` | Current Berlin date, verified unused project allocation after other workloads, and conservative per-call upper bound in whole Neurons. Cover a 12,000-byte prompt plus system instructions and 2,048 output tokens. Refresh before every run including retries. |
| `FEEDS`, `ENDPOINTS` | Approved feed configurations and exact document URLs for optional local packets. Empty by default. |

## Input and generation

A structured feed must already supply checked facts and level-specific references. Configure `FEEDS` as a JSON array, for example `[{"sourceId":"example","url":"https://news.invalid/daily","articlePath":"/reports/"}]`. This example is intentionally unreachable. Review the exact endpoint and document path before configuration. The source record must grant all five permissions with a review interval of at most 90 days. The adapter requests JSON over HTTPS without redirects and limits each response to ten seconds, 256 KiB and 30 articles. Every item must match the article front matter schema. Source links must be on the feed origin under the configured path. The model receives statements and vocabulary requirements, never raw pages. Feed operators must independently verify statements, event keys and attribution. No real publisher has demonstrated this format yet.

Alternatively, supply reviewed article front matter in `scripts/news/queue/YYYY-MM-DD/YYYY-MM-DD-slug.md` and list the exact source URLs in `ENDPOINTS` as a JSON array. The pipeline generates one body at the assigned level. The provider must return one JSON object with a single string field named `text`. It never imports arbitrary RSS or grants source rights automatically.

The 06:17 Europe/Berlin schedule and manual dispatch share one lock. Dispatch with a past date for manual catch-up. Empty runs preserve the previous edition. The model budget reserves at most 80 percent of the supplied allowance, including one possible correction per candidate. Provider failures stop the run. The quota input is a snapshot, not a persistent meter. Before unattended operation, arrange a trusted allowance refresh and account for failed attempts and concurrent workloads. Never reuse stale values.

## Review and recovery

For D through D+13, review the proposal on `edition/YYYY-MM-DD`. Missing D, a rejected proposal, a historical target or absent attestations also require manual review. Check every story against the evidence, including names, units, certainty and examples. Automated checks detect only some discrepancies. Confirm the provisional `publishedAt` timestamp at approval, update it to the approval time and review the final diff before merging. Review old proposals manually even after the pilot. If a branch push succeeded but PR creation failed, inspect the existing branch and open its PR without generating again.

From D+14, eligible new runs can add only new Markdown articles and an edition to main. They invoke Pages explicitly. A human merge triggers Pages via push. Review at least one edition per week and record errors, corrections, topic coverage and costs. Monitor scheduled workflow inactivity.

If deployment fails, retry Pages on current main without generation. For a live regression, pause, restore known-good files via a reviewed revert on main, then resume and dispatch Pages. The automated rollback test exercises a simulated deployment adapter. Real rollback requires operator action. For factual corrections, retain the original path and add a dated revision reason. For withdrawal, suspend imports, remove affected material from the archive and offline bundle, rebuild and verify links. Previously distributed copies may survive in Git history or on disconnected devices until their next successful update.

## Promote a draft

Drafts of `pnpm draft` are not content. To turn one into content, mark it **Geprüft** in `pnpm desk:drafts` (the desk allows that only when its checks pass), write a plan file and run `pnpm promote <folder> <n1> --plan=<plan.json>`. The plan is strict JSON:

```json
{
  "date": "2026-12-26",
  "generatedAt": "2026-12-26T09:00:00Z",
  "slug": "freibad-schliesst",
  "category": "alltag",
  "eventKey": "freibad-lindenau",
  "source": {
    "sourceId": "gemeinde-lindenau",
    "url": "https://example.org/bekanntmachung",
    "publishedAt": "2026-12-25",
    "accessedAt": "2026-12-26T08:00:00Z",
    "attribution": "Name der Quelle",
    "licenseUrl": "https://example.org/lizenz",
    "changes": "Vereinfachter Text"
  },
  "senses": {
    "Saison": { "lemma": "Saison", "partOfSpeech": "noun", "forms": { "article": "die", "gender": "feminin", "plural": "Saisons" } }
  }
}
```

There is one entry in `senses` for every learning word of the draft, keyed by its form in the text. Nouns need `article`, `gender` and `plural`, verbs `infinitive`, `present`, `past` and `perfect`, adjectives `base` with either `comparative` and `superlative` or a `note`, and phrases `phrase` and `usage`. The tool writes `vocabulary/<letter>/<senseId>.md` (a sense id replaces ä, ö, ü and ß by ae, oe, ue and ss), `news/YYYY/MM/<id>.md` and `editions/YYYY/MM/<date>.md`. An existing dictionary entry with the article's level is reused and its text wins. An entry without that level gets the missing section in A2, B1, B2 order. The edition is partial and unpublished until five stories exist. The source record is never written by the tool: create `sources/<sourceId>.md` with the checked rights first. Preview the result with `KURZBLATT_REVIEW=1` as described below. Release builds still require approved sources and a publication time.

## Local editorial review

Prepare a complete content tree in the ignored `.review/` folder. Use `publishedAt: null` for the edition. For a historical exercise document the actual dates, missing timestamp precision and source scope. Candidate records are readable only in preview. Rejected and suspended records stay blocked. Check permission for local processing before adding material. No preview setting grants publication rights.

Run `KURZBLATT_REVIEW=1 pnpm dev --host 127.0.0.1 --port 4340` and open the project subpath on that port. Check each story’s level, highlighted form, example and source link. Keep this local and separate from the installed reader. CI and release builds reject review mode. Only copy approved files to content after review and use the actual approval timestamp.

## Local measured trials

Only run on a verified free account after checking the [current allocation and model rates](https://developers.cloudflare.com/workers-ai/platform/pricing/). Set `CF_ACCOUNT` and `WORKERS_AI_TOKEN` in a private, ignored `.env.local`. Export `TRIAL_UTC` as today's UTC date in YYYY-MM-DD format and `TRIAL_REMAINING` as the verified whole Neurons available to this project, rounded down. Exclude other workloads. Stop if usage is unknown. Use a single checkout and a single starting balance for the UTC day. Confirm there is no competing usage between runs.

```sh
node --env-file=.env.local scripts/trial.ts large empty
node --env-file=.env.local scripts/trial.ts small empty
node --env-file=.env.local scripts/trial.ts large reuse
node --env-file=.env.local scripts/trial.ts large repair
node --env-file=.env.local scripts/trial.ts large comprehension
node --env-file=.env.local scripts/trial.ts large field
node --env-file=.env.local scripts/trial.ts large structured
node --env-file=.env.local scripts/trial.ts large guided
node --env-file=.env.local scripts/trial.ts large notes
node --env-file=.env.local scripts/trial.ts large anchored
```

These commands make real requests. The two sizes select Llama 3.3 70B FP8 fast and Llama 3.1 8B Instruct. Both sizes support the same scenarios. The comprehension case uses a separate fictional edition about event conditions, personal limits, percentage points, changing baselines and overlapping classifications. It generates vocabulary after the prose. Two comprehension packets intentionally lack calendar dates. V8 holds these before the first provider call. The field case uses five new fictional packets with explicit dates and mandatory learning words. Structured and guided reuse the field evidence with editor-selected boundaries and additional conditions. Structured gives the writer lists of acceptable phrases. Guided hides those lists from the writer, including on retry, and asks for several short sentences per paragraph. Both retain deterministic checks and send the conditions to the reviewer. Run one command at a time and inspect the private results before spending on another variant. The other scenarios use the original five packets. The empty case generates new vocabulary. Reuse requires the existing word forms. Repair discards the first article response as a simulated format failure and permits a single rewrite. A failed stage can prevent later calls, so compare counts alongside costs.

The runner limits prompts to 6,500 bytes and outputs to 900 tokens. For the two selected models, 450 Neurons per call allows for 9,000 input tokens including wrappers and schema at 26,668 Neurons per million and 900 output tokens at 204,805 per million, rounded up. Recheck this assumption before changing prompts or rates. The daily ledger reserves the ceiling before sending and settles measured usage afterward. It refuses to spend over 80% of the starting balance. Errors leave a lock. `pnpm draft` keeps its lock while a reservation is unsettled and after a cost above the reservation or an unknown cost. Verify no active process and reconcile the dashboard with outstanding reservations before removing a stale lock. Retain the ledger throughout the day. This local guard cannot see usage in other checkouts or applications.

The notes and anchored variants use hand-written German fragments keyed by evidence ID. Only the reviewer gets the full fictional evidence. Anchored adds mandatory place names, a distinction between the earlier boat and the planned ferry, and specific inflected alternatives. The private log records matched and total eight-word windows for each draft. Use this to compare wording across runs. It cannot verify accuracy or establish reuse rights.

The summary counts stories that reached vocabulary or review on their first draft, then separates those ready for manual inspection by draft attempt. A story may pass the draft checks and still be held at a later stage. No counter measures publication approval.

Inspect ignored `.review/trials/` JSONL files for requests, response text, timing, tokens, Neurons and decisions. Keep them private. Only share aggregate results. No trial updates the dictionary, article archive or deployment.

### Sentence review

After verifying the same free-trial prerequisites above, run a single supervised experiment with `node --env-file=.env.local scripts/trial.ts large claims`. This makes live requests with five fictional packets. For offline tests run `pnpm exec vitest run tests/claims.test.ts`.

The writer receives numbered editorial notes. Local checks and a separate call to the same model compare each sentence with its note. Only flagged IDs may be returned on one correction pass. The verifier then checks the entire set again. Whole-article checks, vocabulary and final review still apply. An unsupported ID, malformed reply, unresolved issue or article outside the length range holds the story.

Read the private `*-claims.txt` file beside the JSONL log in `.review/trials/`. Each fact ID links to the original evidence. Check each before and after pair, paragraph flow, source meaning and examples. A clean result means ready for human inspection only. Keep both files out of Git. The local patterns are specific to these packets and require editorial work for other stories. The default writer and publishing workflow do not use them.

## Local editorial desk

Run `pnpm desk` and open [Redaktion](http://127.0.0.1:4341/). The server binds to IPv4 loopback and reads the newest local review edition at startup. Use `pnpm desk --demo` for fictional material. The demo also loads when there is no review edition. Restart after changing source files. Keep this port private and stop the server with Ctrl+C when finished.

1. Select a story and compare it with **Belege**. Check the original source, scope, dates and certainty. **Wörter** shows the existing meanings and examples. Edit the article body and add private notes. **Leseansicht** previews the text.
2. **Entwurf speichern** keeps a working copy and runs checks. **Zurückstellen** records that the story needs work. An unsaved edit stays in the browser until explicitly saved. After a conflict, copy the text before reloading.
3. **Geprüft** records the editorial decision if the local checks pass. Check meaning, grammar, sources and vocabulary by hand. **Markdown herunterladen** exports the checked body and original metadata without notes. Validate the downloaded file with the matching vocabulary, sources and edition in a separate preview tree before release. Drafts from `pnpm draft` (opened with `pnpm desk:drafts`) cannot be exported this way.

Working copies live under ignored `.review/desk/` and are keyed by the original article including evidence and vocabulary. Reloading a modified original starts a fresh review while preserving the previous copy. Review decisions never grant rights, modify the original, change the reader preview, write production files or publish anything.

### Optional Eurostat research

Start with `pnpm desk --eurostat` for one read of the German unemployment series at startup. **Recherche** shows the two latest available consecutive months, independent of the selected article. This is a research aid for the editor. It sends no draft or credential to Eurostat. Network or validation failure leaves the desk available without that tab. No data goes to a model.

The [source assessment](superpowers/specs/2026-12-20-quellen-design.md#eurostat-research-pilot) describes the scope and attribution. Verify the actual release and publication time before proposing an article. A monthly table update cannot establish the date of a news event.

### Comparing revised drafts

Keep the original review tree under `.review/`. Prepare a second complete local preview tree under `.review/v2/` with its own sources, editions, vocabulary and articles. The newest editions must have the same article IDs and levels. Keep the original paths even if a title changes. Run `pnpm desk --compare` and open [the comparison desk](http://127.0.0.1:4343/).

**Vergleich** shows the earlier saved text, vocabulary and private notes beside the editable revision. On narrow screens the comparison follows the editor. The original is a snapshot from startup. Restart to pick up changes to the first review. New decisions and notes stay in `.review/v2/desk/`. A checked original does not approve the revision. Downloads contain only the current article and its metadata. Keep its matching dictionary files with it when preparing a separate edition.

Save a working copy to refresh **Quelle**, **Sprache** and **Didaktik**. Check **Belege** for required phrases. Resolve missing event dates in the source record before trying to approve the draft. Changing a source creates a new review version. See the [editorial rules](superpowers/specs/2026-12-20-redaktion-design.md#editorial-quality-v8) for the limits of these checks.

### Optional Destatis discovery

Run `pnpm desk --destatis --eurostat` for both sources or omit either flag. The local **Recherche** tab displays a startup snapshot. Destatis headlines link to the original German press releases from the previous 24 hours. Check the original before drafting. A failed request disables that source for the session. Respect the feed's one-hour refresh interval. [Source scope and attribution](superpowers/specs/2026-12-20-quellen-design.md#destatis-discovery-pilot) must be verified for each item.

### Daily draft review

Keep a separate private content tree under `.review/daily/` with sources, editions, news and vocabulary. The newest edition must have `publishedAt: null` for the daily desk. The following commands run in separate terminals.

```sh
pnpm desk --daily
KURZBLATT_REVIEW=1 KURZBLATT_DAILY=1 pnpm dev --host 127.0.0.1 --port 4345 --ignore-lock
```

Open the [daily desk](http://127.0.0.1:4344/) to compare sources and save notes. The [daily reader](http://127.0.0.1:4345/kurzblatt/) displays the Markdown files. Desk edits stay in `.review/daily/desk/` until an editor explicitly replaces the local draft with an exported revision. Keep the matching vocabulary, then restart the preview and review again. The earlier desk and comparison desk use independent workspaces.

Use a plain YYYY-MM-DD source date when the publisher gives no time. The desk marks the time as unknown. Do not invent a midnight timestamp. Only the private reader and desk accept these records. Resolve the timestamp, rights and attribution separately before using a source in production. A checked draft does not publish an edition.

### Isolated daily reviews

Prepare a separate private content tree under `.review/issues/YYYY-MM-DD/` with sources, news, vocabulary and editions. Run `pnpm desk --daily=YYYY-MM-DD --destatis` with that date and open http://127.0.0.1:4351/. The optional Destatis panel shows current headlines, which can differ from an older edition. Check the original links stored with each article. Keep unapproved material local and track unknown publication times as dates only. The desk never imports a headline as an approved fact.

A persistent source warning still allows notes. Correct missing evidence in the private source facts and reload the desk after restarting it. A changed record starts a separate review. Check both sides of comparisons even if no warning appears.

### V9 review

Keep the original tree under `.review/issues/YYYY-MM-DD/`. Store a revised copy of its four content directories in the `v9/` subdirectory. Preserve IDs and levels. Leave the revision unpublished. Run `pnpm desk --daily=YYYY-MM-DD --compare` on port 4353. For a reader preview run `KURZBLATT_REVIEW=1 KURZBLATT_V9=YYYY-MM-DD pnpm dev --host 127.0.0.1 --port 4354`. The reader uses Markdown, so unsaved edits and local desk decisions stay private.

For each selected fact, optionally supply `headlineAnyOf` (acceptable phrases), `learningWords` (exact surfaces), `officialNames` (literal strings) and `contact` (recipient, email, notice). Verify the address and limits of the invitation. Keep contacts outside the statement. Use `constraints` for explanations and dates that must stay with specific claims. Editors must supply these rules. An automatic pass cannot establish completeness. The rights indicator reflects recorded permissions and dates. It grants no permissions and never publishes a draft.

### V9.1 review

Keep the V9 baseline in `.review/issues/YYYY-MM-DD/v9/` and place revised source, edition, news and vocabulary trees alongside it in `v9.1/`. Leave IDs and levels unchanged and keep review records separate.

- Run `pnpm desk --daily=YYYY-MM-DD --compare --v9.1` on port 4355.
- Run `KURZBLATT_REVIEW=1 KURZBLATT_V91=YYYY-MM-DD pnpm dev --host 127.0.0.1 --port 4356` for the private reader.
- Add an optional `reference` with `publisher` and `url` to a vocabulary file for independently researched definitions. The reference applies to that sense across levels.
- Edit contact details in the selected facts. Regenerate or remove the derived final `## Kontakt` section after any change. Never include contact text in the reading passage.
- For a candidate press release, verify the publisher, scope, exceptions and current terms. Record the exact URL, attribution and change disclosure in `manualReuse.url`, `manualReuse.credit` and `manualReuse.changes`. Check the retrieval, adaptation and web publication permissions individually. The review window must be at most 90 days. The local indicator does not grant Git storage, model processing or release approval.

For [Destatis standard publications](https://www.destatis.de/DE/Service/Impressum/copyright-allgemein.html), check sole publisher rights and article-specific terms. Name Statistisches Bundesamt (Destatis) and identify adaptations. Review third-party material, joint releases and GENESIS separately. Avoid domain-wide clearance.

### Coverage hints and vocabulary format

The desk compares every saved draft and headline with the selected evidence and lists what is missing or changed under the source hints: numbers, months, weekdays, restrictions such as "nur" or "mindestens", a boundary written as "nach" instead of "ab" and a dropped end point such as "bis zum Veranstaltungsende". It also asks for a second look at a headline that reports a result while the evidence describes a review. The rules and their limits are in the [editorial guidelines](superpowers/specs/2026-12-20-redaktion-design.md#v11-coverage-and-format-checks).

- The hints never block approval or a release. They are derived from the evidence text, so no rule has to be written per story. A hint can be wrong when the draft says the same thing in other words.
- An empty list means only that none of these patterns fired. Check completeness, the sense of each learning word and independent phrasing by hand.
- The release build and the desk both reject a dictionary example that starts with a comma and a definition or example without closing punctuation. The desk also refuses to mark a story as checked with fewer than five or more than eight learning terms.
- Add an optional `senseLabel` to a vocabulary file when one spelling has several senses. The reader shows "Ernte (Menge)" next to the lemma and reads out only the word.
