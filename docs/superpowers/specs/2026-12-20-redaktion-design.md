# Editorial and language guidelines

[Product design](2026-12-20-kurzblatt-design.md) · P01, P02, P04, P10

## Selecting stories for an edition

The editorial day follows Europe/Berlin. First consider stories published since the last successful run, looking back at most 72 hours. Use a 24-hour window for the first run. Use the source publication date. Updates require evidence of a new fact. Exclude repeats and stories presented as more recent than they are.

| ID | Display name | Examples |
| --- | --- | --- |
| deutschland | Deutschland | Transport, schools, local government |
| welt | Welt | International cooperation, society |
| wirtschaft | Wirtschaft | Prices, jobs, trade |
| technik | Technik und Wissenschaft | Research, devices, digitalization |
| alltag | Alltag | Mobility, housing, leisure |
| sport | Sport | Competitions, recreational sports |
| kultur | Kultur | Books, film, exhibitions |
| umwelt | Umwelt | Nature, energy, weather observations |
| spiele | Videospiele | Gaming culture, releases, accessibility |

Assign exactly one primary category per event. Eliminate duplicates by source ID or normalized URL. Also compare the actor, event, location and event date across the last seven editions. Two reports about the same opening count as one story. A revised opening date requires explicit evidence of the change.

Prefer Deutschland when suitable. Then favor unrepresented categories. Within each category, prioritize relevance to everyday life and recency. Break ties using the stable source ID. Reuse a category only to fill remaining slots with independent events. Exclude advertising, rumors, graphic descriptions of violence and individual medical, legal or financial advice.

## Shared facts

Prepare a fact sheet before writing. Give each fact an ID, source, precise reference and time context. Who does what, when, where and with what degree of certainty? Include units, reference periods and comparison baselines for numbers. Avoid direct quotations. Distinguish forecasts, plans and confirmed events. Hold stories when sources disagree on essential facts.

Assign a level before drafting. Choose two everyday events for A2, two suitable for B1 and one with enough context for B2. Each event appears once. Write one headline and one text at its assigned level. Preserve certainty, units and comparison periods. Choose a different event when simplifying would change its meaning.

| Level | Target length excluding headline | Editorial guidance |
| --- | --- | --- |
| A2 | 60–80 words | Short clauses linked by “weil” or “wenn”. Everyday language, chronological order and simple past forms. |
| B1 | 80–120 words | Connect causes and effects supported by sources. Explain specialist terms. Attribute viewpoints clearly. |
| B2 | 120–150 words | Explain nuances in documented relationships. Preserve qualifications and indirect speech. Avoid unnecessary complexity. |

Count words in the visible body. Count each hyphenated compound and decimal number as one word. Round reading time up to whole minutes, with a one-minute minimum. Suggested speeds in ascending level order are 80, 100 and 120 words per minute. Justify length deviations in the review report or regenerate. Assess comprehension separately from word count.

## Style examples for editors

These excerpts illustrate writing styles for editors. Publish only one text per event. The city plans to open its library on Sundays from 10:00 to 14:00 starting in January. The city council has yet to decide. These excerpts are deliberately short.

- **A2** “Ab Januar soll die Bibliothek auch sonntags von 10 bis 14 Uhr öffnen. Der Stadtrat muss noch Ja sagen.”
- **B1** “Die Stadt möchte die Bibliothek ab Januar auch sonntags von 10 bis 14 Uhr öffnen. Der Stadtrat hat über den Vorschlag noch nicht entschieden.”
- **B2** “Die Stadt plant, die Öffnungszeiten der Bibliothek ab Januar auf den Sonntag auszuweiten. Für die zusätzliche Öffnungszeit von 10 bis 14 Uhr steht die Zustimmung des Stadtrats noch aus.”

“Die Bibliothek öffnet ab Januar jeden Sonntag” fails at every level because approval is still pending.

## Vocabulary selection

Mark only expressions that occur in the text. Favor reusable everyday vocabulary, collocations and verbs central to the story. Exclude standalone proper names. Avoid circular definitions. Examples must be complete grammatical sentences illustrating the same sense. Use one example close to the topic and another in a different everyday setting. Fictional examples must avoid new claims about people involved in the story.

| Part of speech | Required information | Example |
| --- | --- | --- |
| Noun | Article, gender, plural or explicit indication that no plural exists | die Entscheidung, die Entscheidungen |
| Verb | Infinitive, third person present, simple past, present perfect with auxiliary | steigen, steigt, stieg, ist gestiegen |
| Adjective | Base form and appropriate comparative forms or a note | teuer, teurer, am teuersten |
| Phrase | Full phrase and usage | eine Entscheidung treffen |

For “steigen” in the sense of an increase at A2, use “Etwas wird mehr oder höher.” Examples are “Im Sommer steigt die Temperatur.” and “Die Preise für Brot steigen.” Create a separate sense for “in den Zug steigen”. Identical spelling alone cannot establish the same meaning. When two senses of one word appear in the same story or in the saved list, give each entry a short `senseLabel` so readers can tell them apart.

## Approval checklist

Check the edition mix and compare each text with its own fact sheet. Mark each criterion as passed or flagged for review. Cover the main point, certainty, numbers, names, language, readability, meanings of marked words, grammar and examples. Record the level and passage for every issue. Incorrect facts, unclear rights or a missing or mismatched level block the article. Style edits must preserve the facts. Check the corrected text and its vocabulary again after changes.

## Draft and review experiment

Prompt version 4 leads with the change, keeps names and uncertainty stable and asks for a new fact in each sentence. Editors should cut vague praise, invented implications, closing summaries and redundant restatements. Keep ordinary German syntax and repeat a key noun when a synonym would make the story harder to follow. Preserve the same meaning at every reading level. A natural sentence can still be false.

The writer returns German prose. The client wraps the body locally so line breaks survive unchanged. Check length, known figures, uncertainty markers, repeated sentences and common filler before any dictionary work. Allow one rewrite with feedback. In the experimental trial, when length is the only issue and the draft is too short and below 1,600 bytes, give the writer its draft and the remaining word range. Treat the draft as unverified. Keep the original facts authoritative. Exclude drafts with unsupported numbers from revision context. Hold a story if the material cannot support its length. Never add unsupported detail to satisfy a minimum.

In the local experiment, ask for seven candidates in order of teaching value. Accept a response containing five to seven structurally valid candidates. Select the first five distinct surface forms found verbatim in the article with two different example sentences. Hold the draft if fewer than five qualify. Never infer a different inflection. In the reuse scenario, keep the five existing references. Require a German definition and two distinct examples per entry. Check meaning, spelling, forms, grammar and reading level manually before adding a sense to the dictionary. Trial notes omit morphology and cannot be imported as published senses.

A fresh request to the same model compares the article and notes with the evidence. Each of source fidelity, language and teaching quality must pass with an empty issue list to reach manual review. A second request shares model biases. Check names, scope, numbers, negations, pending decisions and example claims independently. Neither outcome grants permission to publish. The scheduled path still requires reviewed terms up front.

## Editorial quality v8

Prompt version 8 implements the following editorial rules. Use them for drafts, manual edits and reviews. Keep the evidence and editorial judgment separate. A statistic can be accurate while its surrounding sentence implies the wrong cause or period.

- A2 readers should encounter one idea at a time. Use familiar verbs, including the perfect tense where natural. Explain unfamiliar quantities concretely. Prefer a repeated key noun to an ambiguous pronoun.
- B1 readers should understand what a comparison measures and what it leaves open. Introduce institutions by their verified role. Prefer direct verbs and consistent terminology.
- B2 readers should be able to identify the surveyed group, the observation period and the limits of the results. Distinguish reported motivations from possible interpretations.
- Preserve the unit, reference group, baseline, uncertainty and direction of change. Separate volume from monetary value, producer prices from retail prices and monthly averages from totals. Use evidence for each extra detail. Keep publication dates and observation periods distinct.
- Choose five useful words in context. Include verbs and phrases when natural. At higher levels, prefer topic-specific senses to generic time and number words. Do not invent a sentence merely to include a word.

### Comprehension across levels

- Explain the concept needed to understand the headline in the article itself. Use the five glossary slots for difficult terms and expressions learners can reuse. Give two natural examples for each sense. A reader should understand the story without opening a definition.
- For events, name the item, who each limit applies to, when each phase starts and how to register if the source says so. Preserve the difference between a request and a requirement.
- Identify the whole behind each percentage. Explain percentage points as the difference between two percentage values. State changes in the basis of comparison explicitly. Never combine overlapping classifications. Document derived figures with their inputs and rounding in the evidence before drafting. Do not assign an unexplained remainder to an invented category.
- Make large units concrete in German. Illustrate an abstract distinction with a supported example. For apparently conflicting rankings, compare like units or omit the secondary ranking. Keep causes separate from arithmetic.

### Three review dimensions

- **Quellentreue** checks the selected evidence. Pass the core flag and editor-defined constraints to the writer and critic. Keep subgroup limits, time windows, survey populations and required caveats in the text. A detected undated weekday in a selected core statement stops the trial before model use and excludes the item from the generation queue. The desk accepts an open draft but blocks approval and export. Production content loading repeats the evidence checks.
- **Sprachqualität** covers sentence structure, level, natural transitions and terminology. A question mark prompts an editor to check for unnecessary rhetorical questions. Fewer contrast markers than in the core statements prompt a check for lost comparisons. The count cannot identify the exact relationship. Both signals remain advisory.
- **Didaktische Qualität** covers explanations, examples, sense and learner value. Prefer direct wording such as “Eine Billion entspricht 1.000 Milliarden.” Other grammatically valid constructions can prompt a suggestion without blocking approval.

The experimental critic must return three booleans named `source`, `language`, `teaching` and an `issues` list. An omitted or false dimension, any issue or a malformed response holds the story. The deterministic checks also apply when the model is unavailable. Human review still covers paraphrases, negation, evidence completeness and claims whose wording passes a literal check. No automatic check grants publication permission.

### Style diagnostics

The desk applies simple German text checks. Mean sentence length targets are at most 10, 14 and 18 words for A2, B1 and B2. Prefer one percentage per A2 sentence and at most two at higher levels. These are editorial preferences. Sentence splitting is approximate. Checks also look for ambiguous terminology, unexplained institutions, weak estimate labels and overly general vocabulary. Hints also flag potentially unexplained percentage points and large number scales, plus selected indirect sentence openings at A2 and B1. These patterns may miss equivalent explanations. The experimental model reviewer receives these hints alongside the actual generated vocabulary.

The desk presents separate counts for source fidelity, language and teaching quality. Zero hints provide no assurance of accuracy or readiness. Inspect dates, grammar, facts and examples before publication.

- Use two or three coherent paragraphs. For one-off events and registration deadlines, verify the date with the source. Never infer a date from a weekday and the edition date. Weekday hints recognize common German forms and may miss other phrasing.
- Use German thousands separators for quantities and keep calendar years ungrouped. Compare grouped quantities against evidence after normalizing separators. Preserve decimal commas and units.
- Use plain German definitions that are easier than the word being taught. Prefer short everyday examples over unverified claims about a country or population. Check both examples for the intended sense and correct inflection.
- The trial sends vocabulary warnings separately to the critic. A small list of English markers and a narrow passive construction with a modal and an infinitive ending in *-ieren* trigger a hold even if the critic passes the entry. Names and unusual syntax may need human review. Numbers in examples, potentially unsupported claims and difficult A2 definitions trigger advisory hints. These patterns cannot check all translations, factual claims or grammar. They do not alter existing desk decisions.

### Feedback cycle

Keep original drafts and review notes private. Derive a general rule from a recurring problem, write a regression test with fictional material, then change the prompt or diagnostic. Compare a new edition with the same IDs and levels. Read both versions and the vocabulary aloud before deciding whether the change helped. Capture false positives and exceptions in the next review. Never copy free-form notes into prompts or public tests.

### V8.1 comparison and evidence review

Preserve both groups, the measure and the direction of each comparison. Test a reversed ranking where the branch with more stock has fewer loans. A contrast marker alone cannot establish the reference group. Editors can require literal wording for a specific comparison. Other comparisons still need human review.

Missing core evidence blocks approval even during unsaved edits. Keep the warning visible and allow notes. Correct the source record before reviewing a new revision. Never infer a one-off event or deadline from the edition date. Keep separately dated fictional cases for the positive path.

A date-selected private desk must load the requested unpublished edition or stop. Notes and decisions stay with their own edition and revision.

### V9 evidence and learning review

Replace the numeric score with independent automatic, editorial and source-rights states. A successful check means the configured tests found no issues. It cannot certify meaning, rights or reading level. A checked draft with unresolved rights remains local. A new revision starts open and preserves its baseline.

Selected facts can specify exact official names, acceptable headline phrases, required vocabulary surfaces and a structured contact. The editor checks the magnitude of change, statistical method, intended audience, purpose, names and headline against the release. Use same-sentence constraints to link a date to guest hours or a number to a qualification. Preserve explicit extrapolation language for core evidence. Verify the unit, method and reporting population.

Prefer central terms, recurring units and topic-specific vocabulary. Match singular and plural to the highlighted word. Explain the headline concept in context. The desk supports five to eight terms. Model trials select five and prioritize required words. Missing mandatory terms hold the story.

Display the recipient, address and scope outside the body. Never infer contact details or a release number from the URL. Flag Berlin page identifiers used as press release numbers. Never send the structured contact block or desk notes to the writing model.

### V9.1 reading and reuse checks

- When a release claims a first and describes a pilot, explain the chronology. Avoid inferring permanence or priority. Give examples of umbrella terms when the evidence supplies them.
- Flag uncovered runs of at least 16 letters in A2 copy for human review. A highlighted phrase can cover an inflected word. Length is a heuristic and cannot establish CEFR level. Editors can still require shorter terms explicitly.
- Store a dictionary reference separately from the news source. Display its publisher and HTTPS link in the word dialog and the desk. A dictionary reference supports the meaning only.
- Export selected contacts as a readable final Markdown section derived from the structured facts. A matching section is excluded from word counts and term offsets. Reject a conflicting section. Legacy documents without a visible section remain readable.
- Separate a dated, exact-document reuse assessment from approval to run the automated pipeline. An expired assessment, changed credit, different document, missing permission or altered disclosure invalidates the indicator. No desk indicator publishes an article.

### Supervised trial and teaching checks

- Evaluate the same five fictional packets before and after a prompt change. Record first-draft acceptance separately from eligibility for manual inspection after vocabulary and review. Count preflight holds in the denominator. Preserve the two undated cases in the older comprehension trial.
- When generating a new glossary, check each required surface form in the draft before requesting vocabulary. Give the writer at most one retry. If a required form is missing from the selected entries, stop before model review.
- Flag an example repeated across entries and A2 examples longer than twelve words. These are editorial hints. Inspect whether a definition matches the intended sense and whether a usage example changes a condition in the article. Passing the checks does not establish either.

### Structured evidence experiment

- Keep the original field scenario and the default writer intact. Test the experimental variants only on synthetic data. An editor selects the start of each block and assigns its certainty and required phrases. Rejoining the blocks must reproduce the input verbatim.
- Keep a time or exception with its subject. Preserve the difference between confirmed trials and future proposals. Validate all required blocks before calling the writer and check anchor phrases before spending on vocabulary.
- Compare first-pass eligibility, retry outcomes and actual usage. Inspect sentence length, distinct wording, unsupported causes, vocabulary senses and the scope of examples separately. Literal phrase checks can reject paraphrases and miss contradictory statements.
- Show a source hint when the whole draft matches the selected evidence after ignoring punctuation, case and whitespace. This checks only full matches against the supplied facts.
- For a quantity tied once to the previous year in the selected facts, flag repetition or loss of that time reference in the draft. The heuristic covers common German phrases and selected units. A human must resolve the comparison.

### Notes experiment

- Keep synthetic writing notes separate from desk comments. Associate each group with its evidence ID. Preserve dates, figures, names and uncertainty. Stop before a provider call if a selected group has no notes.
- Give the writer only selected notes and their metadata. Run the existing checks and reviewer against the full selected evidence. Keep the one-retry limit and the manual publication gate.
- Measure shared sequences of eight words across the final draft of every story, including holds. Count a draft position once even if the sequence occurs repeatedly in the evidence. Report the total number of positions alongside matches. A low rate says nothing about factual completeness.

### V10 sentence review experiment

1. Bind each selected note to a stable fact ID and a one-based position within the versioned packet. Keep the original statements for whole-article review. The trial uses editor-prepared notes and checks. It does not derive claims automatically from external pages.
2. Require one German sentence per requested ID. Retain the source order even when responses arrive out of order. Use typed model responses, validated again locally. Reject duplicate or unexpected IDs. Treat an omitted sentence as missing.
3. Compare figures, named terms and editorial conditions locally. Most conditions must hold within the same sentence. An explicit block rule may consider a nearby sentence under the same evidence ID. A separate model request must return a verdict for every ID. Only OK clears that check.
4. Send only failed notes, prior sentences and reasons for one repair. Preserve all other text. Verify every ID again and validate the reconstructed article. A length problem alone cannot authorize a change to an otherwise verified sentence.
5. Keep vocabulary, language and teaching review after the sentence checks. Save the private comparison, including holds. Never publish from the trial. A verdict indicates eligibility for human review and cannot establish factual accuracy or publication rights.

### V10.1 editorial follow-up

- Preserve the actor, object, location, time, scope of a restriction and degree of certainty. Check each planned action, even when an earlier sentence already calls the project a proposal. A suggested action must not become an obligation. Keep the estimated quantity explicit.
- If the first selected core fact is planned or estimated and the headline has no corresponding cue, request a human check. Explicit headline rules take precedence. The cue list cannot establish whether a title is accurate.
- Check selected confirmed evidence and copy against the edition date. Block statements that appear to report completed results for a German half-year that has not ended. This narrow check recognizes common reporting verbs and explicit half-year labels. Verify other periods and mixed statements manually.
- Flag exact sentence reuse between article and examples. For A2, prefer present or perfect tense and examples up to twelve words. Flag selected past-tense forms and three or more purpose clauses with “um … zu”. Treat these signals as teaching advice.

### V11 coverage and format checks

- Compare the draft and headline with the selected evidence. Derive anchors from the evidence text so that no editor has to write a rule per story. Report a number, a month name or a weekday that the draft drops. Years and ordinal period names such as "3. Quartal" stay optional. A four-digit quantity followed by a unit is not a year. The draft may write a number with or without a thousands separator, or as a word from two to twelve.
- Report a restriction such as nur, ausschließlich, frühestens, spätestens, mindestens, höchstens, bereits, unverändert or vorläufig when the draft has no equivalent. The mapping lists the accepted wordings and errs on the permissive side.
- Report a boundary the draft turns from inclusive to exclusive, for example "ab 18 Uhr" written as "nach 18 Uhr", "bis 7 Uhr" as "vor 7 Uhr", "mindestens" as "mehr als" and "höchstens" as "weniger als". Report an end point such as "bis zum Veranstaltungsende" that the draft no longer mentions.
- Report a headline that does not signal a review or an open decision when the selected evidence describes one ("Prüfung", "beauftragt", "nicht gefasst"). The check works from the evidence text and so also applies when the fact is marked as confirmed. An explicit `headlineAnyOf` takes precedence.
- Show all of this as desk hints. None of it blocks approval or a release. A hint means "look here". It does not prove an omission, because the draft may express an anchor in words the mapping does not cover. Passing the hints does not establish completeness, the right sense or independent phrasing. Do not require a verb in a headline.
- Reject a dictionary entry whose example begins with a comma or whose definition or example lacks closing punctuation. The build and the desk use the same function. Advise when a definition repeats its own headword after its first three words, so an opening such as "Der Median ist ..." passes. The check compares the exact surface and neither resolves stems nor judges meaning. Allow five to eight learning terms per story and block desk approval outside that range.
- Let a dictionary entry carry an optional short `senseLabel` such as "Menge" or "Arbeit". The reader shows "Ernte (Menge)" in the dialog, the word list and saved words, and it pronounces only the lemma.
