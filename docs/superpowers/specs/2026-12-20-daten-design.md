# Markdown and data contracts

[Product design](2026-12-20-kurzblatt-design.md) · P02, P04, P05, P09

## Authoritative files

| Pattern | Contents and lifetime |
| --- | --- |
| `content/news/JJJJ/MM/JJJJ-MM-TT-kurztitel.md` | One file per event with one fixed level and one text, permanently under version control |
| `content/vocabulary/b/bibliothek-ort.md` | One entry per sense, grouped by the first letter of its ID |
| `content/editions/JJJJ/MM/JJJJ-MM-TT.md` | Order, articles actually published and edition status |
| `content/sources/quellenkennung.md` | Rights review for each approved collection, including exceptions |

Only valid editions included in the publication set reach the site. Keep unpublished drafts off the publication branch. Calendars, search indexes, offline packages, HTML and JSON are reproducible outputs. Maintain a single authoritative news collection.

## Identity and filenames

Lowercase the German title and replace ä → ae, ö → oe, ü → ue and ß → ss. Collapse other separators into single hyphens. Trim leading and trailing hyphens. Allow only a–z, 0–9 and internal hyphens. If the result is empty, require an editor to supply a short title. For same-day collisions, check the event first and then append permanent suffixes -2, -3 as needed. Keep the date, ID and path stable after first publication, even after headline corrections.

For example, “Neue Züge für Köln” on 20 December 2026 produces `2026-12-20-neue-zuege-fuer-koeln.md` and `/kurzblatt/2026/12/20/neue-zuege-fuer-koeln/`. The ID is the filename without its extension. Store the edition date as a Berlin calendar date string rather than a midnight UTC timestamp.

## YAML front matter fields

All files use UTF-8, unique keys and an integer schemaVersion starting at 1. Unknown versions or fields fail validation. Exclude executable expressions, embedded HTML blocks and external embeds. Markdown text must remain readable directly on GitHub.

### Article

| Field | Type and rule |
| --- | --- |
| id, date, slug | Nonempty. Must match the directory, filename and edition. |
| title, category | German headline and exactly one ID from the [editorial guidelines](2026-12-20-redaktion-design.md). |
| eventKey | Stable identifier for detecting repeat events, independent of headline and source. |
| generatedAt, aiGenerated | UTC timestamp ending in Z and a boolean. Always true for AI-generated content, even after corrections. |
| sources | At least one source record with sourceId, url, publishedAt, accessedAt, attribution, licenseUrl, changes. Only explicitly allowed HTTPS destinations. |
| facts | Short facts written in original wording with id, sourceId, locator, statement, core and certainty. Optional constraints preserve key qualifiers. At least one core fact. No copied articles. |
| level | Exactly one of A2, B1 or B2. |
| factIds, terms | Top-level arrays. Reference every core fact and annotate five to eight expressions in the single text. |
| revisions | Chronological list of timestamps and reasons for corrections to this story. Initially empty. |

The body has exactly one heading such as `## B1` matching the level in front matter, followed by at least one German paragraph. Reject extra headings and legacy multi-text records. No additional languages. Never enter word counts, reading times or HTML IDs manually.

Each terms entry contains senseId, surface and occurrence. After Unicode NFC normalization, the visible form must match an entire word or contiguous phrase exactly. Count occurrence from 1 within the article, respecting case. Reject overlapping spans, missing matches and unknown senses. In “Die Preise steigen. Auch die Mieten steigen.” the pair “steigen”, 2 refers to the second sentence. Mark separated verb components only when the selected form remains unambiguous.

### Dictionary

The senseId matches the filename without its extension. Also require lemma, partOfSpeech and forms appropriate to the part of speech. Preserve the same meaning across levels. Give each required level its own body heading, one explanatory paragraph and exactly two list items containing examples. Validate the presence of a matching section for each senseId and level combination in use. Include optional word families only when the relationship is verified. An optional `senseLabel` (at most 40 characters) names the sense next to the lemma, for example "Ernte (Menge)". It does not replace the senseId and is never used for matching. Definitions and examples must end with a full stop, question mark or exclamation mark, and an example must not start with a comma.

Keep the same ID when improving an explanation. Assign a new ID to a new meaning. When merging entries, keep aliases so older articles and saved lists still work. Updating a dictionary entry triggers validation of every referencing story.

### Edition

Require date, articleIds, status, publishedAt, generationMode and schemaVersion. The articleIds list is ordered and has no duplicates. A complete edition contains exactly two A2, two B1 and one B2 article. Use the order A2, A2, B1, B1, B2 by default. A partial edition contains one to four and requires a German notice in the body. The same per-level maxima apply. Zero articles produce no edition. The generationMode field identifies manual or automatic approval. The publishedAt field records approval time. Exclude reviewers’ personal data from front matter.

### Source

Require sourceId, publisher, scope, allowedHosts, termsUrl, license, attributionTemplate, exclusions, checkedAt, reviewBy, state and permissions. Track permissions for retrieval, processing by the AI provider, adaptation, public Git storage and web publication separately. Any missing permission blocks automatic import. Document the evidence and rationale in the body.

## Allowed values and error reporting

- Allowed certainty values are confirmed, planned, estimated and disputed. A disputed core fact blocks publication. The core field is boolean. Each factIds entry must reference a fact from the same article. For multiple documents from one collection, sourceId identifies the collection and locator also contains the exact document URL.
- Source state is candidate, approved, suspended or rejected. Generation requires approved status, five affirmative permissions and an unexpired reviewBy date. Previously published editions use evidence recorded at publication. An expired review date alone must not block a historical build.
- The generationMode value is manual or automatic. Proposed editions may set publishedAt to null before approval. The publication build requires a valid UTC timestamp. A preview build alone must never add a date to the public calendar.
- Report the file, affected level, field path and a clear reason in German for each error. Example “A2 · terms[1] · Das Wort steigt kommt nur einmal vor.” Never log complete input texts.

## Local data

Every key starts with `kurzblatt:v1:`. Never read or delete other data on the same domain.

| Key | Meaning | Fallback |
| --- | --- | --- |
| preferences | Font size, color scheme and speed | Normal, system, 1× |
| current | Edition date, last ID, visited IDs, completion status | First story, empty history |
| words | One entry per senseId with level, short German definition, examples, forms, article path and save time | Empty list |
| offline | Version and date of the last complete package, recoverable from cache | Offline status unknown |

Reset corrupted settings individually. If storage is blocked, use session memory and show “Änderungen bleiben nur bis zum Schließen erhalten.” Never silently remove saved words when storage is full. For data migrations, read and validate first, write to new keys and then read back. Release old data only after successful migration. Test article schema changes against historical examples.

## Local date precision and preview isolation

The preview-only source schema accepts an ISO calendar date in addition to the normal UTC timestamp. Preserve the observed precision in local exports. Reject impossible dates. Keep the stricter UTC schema for all live inputs, including queue headers and feeds. Edition approval remains a separate nullable timestamp in preview.

The current working edition lives in a separate private tree. Read draft Markdown directly from the selected tree during preview. Two local readers sharing a checkout must never obtain drafts from a common Astro content cache. CI and release contexts reject review mode.

## Optional evidence constraints

Editors can add one to eight constraints per fact. Every selected constraint must match in the article body. Each `anyOf` contains one to five approved phrases of up to 100 characters. With a `subject`, that subject must appear and **every** sentence containing it must include at least one approved phrase. Without a subject, one matching sentence is sufficient.

```yaml
constraints:
  - subject: "40 Prozent"
    anyOf: ["der befragten Gäste", "der Befragten"]
  - anyOf: ["keine Gründe", "Gründe sind unbekannt"]
```

Phrase matching ignores case and normalizes whitespace and common punctuation. It does not infer a synonym, a different inflection or the meaning of a negation. Use verified wording and include suitable alternatives. Update the source record if an editor verifies another wording. Review the new version before export. Existing records without constraints remain valid.
