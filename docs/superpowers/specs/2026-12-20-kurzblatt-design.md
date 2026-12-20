# kurzblatt. · Product design for the first release

20 December 2026 · For review · [Documentation index](../../../README.md)

## Goal and measure of success

Someone with a minute to spare on the train should be able to start reading a short news story immediately. Readers with more time can look up a word, choose a different story or open older editions. Reading one story is enough. There are no reading quotas, scores, streaks or reminders about missed days.

The primary acceptance scenario starts in a fresh browser session. The first German sentence is visible without signing in, taking a placement test, installing anything or making a choice. A reader opens a word, understands it through an example and returns to the same spot in the text. They can close the page at that point. Their saved words are available locally on their next visit.

## Agreed scope

| ID | Required outcome |
| --- | --- |
| P01 | The interface, news, help, definitions and examples are entirely in German. No translation feature. |
| P02 | Five current, distinct text stories per regular edition. Each story has one fixed level. Include two A2 stories, two B1 stories and one B2 story. |
| P03 | One story in focus, navigation in both directions, progress, reading time and a quiet ending. |
| P04 | Contextual definitions, a personal vocabulary list and German speech playback with adjustable speed. |
| P05 | Persistent Markdown files with the date and title in each filename. Calendar, day, year and month views, and shareable links. |
| P06 | An installable web app with access to the last fully saved edition. Works on mobile and desktop. |
| P07 | Prepare editions manually for now. Once enabled, run generation daily or every other day. No paid fallback service. |
| P08 | Keep manual approval until the operator explicitly enables automation after a successful two-week pilot. |
| P09 | Public open-source project on GitHub Pages under /kurzblatt/. The design requires no changes to the main site. |
| P10 | Nine topics including video games. No editorial images, advertising or user accounts. |

## Proposed defaults

These choices clarify how the product will work. They remain open to revision during design review.

- Open a complete edition with an A2 story. Use the system color scheme, normal text size and normal playback speed.
- Annotate five to eight expressions per story. Reuse an existing sense when it fits the context and has a definition at that story’s level.
- Word counts and reading speeds are editorial guidelines. Levels support learning and carry no formal certification.
- Target start time of 06:17 in Berlin. If material is scarce, publish a clearly labeled smaller edition. If no story qualifies, keep the last edition visible.
- The MIT license covers the software. Editorial content is excluded. Check rights to editorial content, data and third-party material by source.
- The product name is “kurzblatt.” Trademark availability remains unverified.

## Architecture decision

| Approach | Benefit | Trade-off and decision |
| --- | --- | --- |
| Astro with Markdown and static output | Readable version history, direct links and reliable reading without an API | Requires a rebuild after changes. Preferred for this publication volume. |
| Browser loads a shared JSON archive | Few page types | Large initial transfer and extra work for permanent links. Use only small derived indexes. |
| Running service with a database | Custom queries and synchronization | Additional operations and quotas. Reconsider if cross-device accounts become necessary. |

The editorial process produces files according to the [data contract](2026-12-20-daten-design.md). A separate build reads only approved files. The [reading experience](2026-12-20-leseerlebnis-design.md) works independently of the AI provider. Switching models must leave existing articles and links intact.

## Review and release sequence

1. **Feasibility**. Document rights, quality and quota usage for a trial edition following the [source review](2026-12-20-quellen-design.md). Synthetic data cannot establish actual costs.
2. **Reading trial**. Review a full fictional edition covering the three levels. Assess the [language guidelines](2026-12-20-redaktion-design.md), word explanations and mobile interaction together.
3. **Archive and offline operation**. Test at least two editions across a month boundary following the [architecture specification](2026-12-20-architektur-design.md).
4. **Publication**. Test failed runs and withdrawal in a trial environment before starting the [pilot](2026-12-20-publikation-design.md).
5. The [acceptance matrix](2026-12-20-abnahme-design.md) lists the evidence needed. Record a traceable result for each approval. This specification records no test results.

## Boundaries

Quizzes, full-text search, personalized topics, synchronization, push notifications, a full offline archive, translations and a dedicated translation service are outside the first release. Video games are a news topic. There is no planned gameplay feature. Assess future features by how well they serve short reading breaks.
