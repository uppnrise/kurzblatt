# German drafting trial, 20 December 2026

Keep approval manual. Neither writer delivered a complete edition. For further supervised work, try Llama 3.3 first on stories with nuanced conditions. Its B1 bank draft preserved existing appointments, their times and the new location. Its opening still implied the whole bank was moving. The evidence only established a change to the consultation venue. A model review accepted that wording.

## Method

The same five fictional packets covered local transport, park seating, bank appointments, a proposed film series and a running event. No publisher content was sent. Each edition had two A2, two B1 and one B2 task. All runs used temperature 0.2 and at most one rewrite per story. A separate call to the same model checked the article and vocabulary when earlier checks passed. Manual means eligible for a person to inspect. No articles were approved.

The initial structured article experiments returned stray model markers, short copy and an empty vocabulary list. Version 4 requested plain prose and retained structured vocabulary and review. Figures below are the original observations before correcting a false rejection of German punctuation. Each row represents one run. Call counts include corrections. Seconds sum request durations.

| Writer and scenario | Draft calls | Word calls | Reviews | Input tokens | Output tokens | Seconds | Neurons | Manual / 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Llama 3.3 70B, empty | 9 | 2 | 1 | 6308 | 1895 | 43.7 | 556.33 | 1 |
| Llama 3.1 8B, empty | 6 | 4 | 4 | 7951 | 4942 | 24.5 | 205.06 | 1 |
| Llama 3.3 70B, reuse | 10 | 0 | 1 | 6937 | 1373 | 27.5 | 466.19 | 1 |
| Llama 3.3 70B, repair | 7 | 3 | 1 | 5483 | 1902 | 56.9 | 535.76 | 1 |

The four measured runs used 1,763.34 Neurons. Three preliminary runs used 850.89. Across all 81 requests the unrounded measurements sum to 2,614.22 Neurons after rounding once. These numbers come from response usage fields. They exclude unrelated account activity. Failed drafts often skipped vocabulary and review, so these runs cannot establish the cost of a successful daily edition.

## What to fix next

- A2 drafts repeatedly missed the minimum. The bus story stayed below 60 words even after correction. Supply more independently checked details or select another event. Keep the minimum and reject padding.
- Requiring exact dictionary forms ahead of time caused unnecessary failures. Prefer selecting useful words after drafting and checking their senses manually. The smaller model once invented a time difference between Berlin and Munich in an example. Check examples as carefully as the article.
- The previous validator mistook a colon before a list of routes for a link. Local replay now accepts that punctuation. The replay does not add a review or change any measured result.
- Repeat on new authorized packets and require reliable full editions, verified dictionary forms and manual editorial sign-off before considering automation.

## Comprehension trial, 21 December 2026

We tested Llama 3.3 70B FP8 fast with the version 6 draft instructions and one optional rewrite. All inputs were fictional. The original packets give a comparison with the earlier experiment. The new packets cover an observatory visit, plant distribution, a school survey, library loans and payments. They test conditions, changes in rules at a specific time, percentage points, two comparison periods and overlapping classifications. Each row is a separate run. A single run cannot establish a reliable pass rate.

| Scenario | Draft calls | Word calls | Reviews | Neurons | Manual / 5 |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original packets | 8 | 2 | 0 | 512.58 | 0 |
| Comprehension packets | 10 | 0 | 0 | 451.21 | 0 |
| Include short draft and missing word count on retry | 10 | 2 | 2 | 718.77 | 2 |
| Bound the expansion and handle equivalent German numeric expressions | 9 | 5 | 1 | 898.04 | 0 |
| Request seven word candidates and retain five exact matches | 10 | 5 | 5 | 1236.47 | 4 |

The five runs consumed 3,817.06 Neurons in 69 calls, rounded after summing the usage records. The last run took 101.5 seconds of request time and used 17,282 input tokens and 3,787 output tokens. Every story needed a second draft. Earlier runs skipped some stages, which lowered their cost. No live sources or private review notes went to the provider.

### Findings

- The original length feedback omitted the draft. Including the short text helped recover missing details. One response repeated a registration deadline and another changed a comparison of book counts into a comparison of shelf counts. The same-model reviewer passed both.
- Two valid forms triggered numerical holds. The checker now reads a shared percentage unit in a range and recognizes the German word for one thousand before billions. These checks cannot verify which period a value describes.
- In the fourth run four vocabulary sets failed the exact-match check. A derivative or infinitive can have a different surface form. The last run offered up to seven candidates in teaching order. All five stories supplied five usable matches, with definitions and two examples still subject to editorial review.
- The final reviewer held the plant story, which added a purpose for the small pots. It cleared the payments story despite a definition that left out single-person households. The rent example also failed to name the two overlapping categories clearly. Require a human to check definitions, exceptions, and the denominator for each percentage. Retain manual publication.

## Field trial, 23 December 2026

Two supervised runs used Llama 3.3 70B FP8 fast on the same five new fictional packets before any human edits. All five packets passed preflight. The second run requested three similarly sized paragraphs, a common length target across instructions for each level and additions based on missing facts. It also asked for shorter, distinct vocabulary examples. We retained the V9.1 prompt after the comparison.

| Prompt | Drafts | Glossaries | Reviews | Input tokens | Output tokens | Seconds | Neurons | First pass to manual | After retry to manual |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| V9.1 | 10 | 3 | 3 | 19913 | 2823 | 72.37 | 1109.20 | 0/5 | 3/5 |
| Experimental V9.2 | 10 | 1 | 1 | 15642 | 1474 | 32.76 | 719.02 | 0/5 | 1/5 |

| Packet | Level | V9.1 words, first → retry | Experimental words, first → retry |
| --- | --- | ---: | ---: |
| Lost property | A2 | 25 → 67 | 41 → 54 |
| Bread workshop | A2 | 47 → 72 | 56 → 72 |
| Ferry proposal | B1 | 62 → 79 | 74 → 60 |
| Harvest estimate | B1 | 62 → 93 | 43 → 42 |
| Repair statistics | B2 | 109 → 106 | 79 → 84 |

All ten initial drafts were short. The experimental harvest retry also omitted voluntary participation and the repair story dropped the official program name. Early holds skipped later calls, so the lower cost cannot establish savings for a complete edition. Across both runs 28 requests used 1,828.22 Neurons. One run per variant cannot isolate the effect of any single change.

Human inspection found a vocabulary example extending an ID requirement from collection to entering the office. Another definition described harvest time where the article measured the crop. Both passed model review. The experimental bread workshop repeated one example across two terms. A local teaching hint caught the duplicate even though the model accepted it. Keep approval manual. In the next experiment, supply distinct evidence items for conditions and exceptions and check their coverage before expanding short drafts.

## Structured evidence, 23 December 2026

We reused the five fictional field packets with Llama 3.3 70B FP8 fast. Each packet was already written in German prose close to its target length. We manually marked three or four groups of related statements and added checks for details such as phone registration, the earlier ferry route and excluded repairs. The inputs contain no publisher text. The tests verify that rejoining the groups restores the original evidence.

| Variant | Draft calls | Glossaries | Reviews | First pass to manual | Additional after retry | Neurons |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| V9.1 field baseline | 10 | 3 | 3 | 0/5 | 3/5 | 1,109.20 |
| V9.3 structured | 7 | 4 | 4 | 3/5 | 1/5 | 1,104.32 |
| V9.4 guided | 6 | 4 | 4 | 4/5 | 0/5 | 933.57 |

Each variant ran once. Both experiments used a shorter review prompt than the baseline and retained one optional retry. V9.3 showed the writer alternative ways to express conditions. The first workshop draft strung several alternatives together and then claimed the registration method was unknown. The ferry draft invented reasons. The harvest draft repeated the previous year's quantity in the projection. The reviewer missed those last two problems.

V9.4 withheld the alternative phrases from the writer and asked for several short sentences per paragraph. Average A2 sentence lengths fell from 16.8 and 20.3 words to 6.6 and 8.0. The lost property and ferry drafts reproduced the full sequence of words in their evidence packets. The harvest text moved a time reference away from its original context. The first repairs draft dropped an exclusion. The retry restored it but repeated a sentence and was held.

The two new runs used 2,037.89 Neurons across 29 calls. The manual counts measure eligibility for inspection only. No stories were approved. The additional period and wording hints were developed after observing these failures and do not change the recorded outcomes. Keep V9.1 as the default. Test short factual notes without ready-made sentences on unseen events before drawing conclusions about independent writing.

## Short writing notes, 23 December 2026

We prepared German notes by hand for the same five fictional packets. This tests writing from notes. It does not evaluate automated extraction. The full evidence remained available for local checks and model review. No private desk notes or publisher material went to the provider.

| Variant | Drafts | Glossaries | Reviews | First pass to manual | Additional after retry | Neurons | Matching eight-word sequences |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| V9.4 guided baseline | 6 | 4 | 4 | 4/5 | 0/5 | 933.57 | 339/431 (78.7%) |
| V9.5 notes | 9 | 1 | 1 | 1/5 | 0/5 | 615.55 | 19/383 (5.0%) |
| V9.6 anchored | 10 | 2 | 2 | 0/5 | 2/5 | 783.43 | 8/364 (2.2%) |

We replayed the last draft of every story locally, including held drafts. After normalizing case and ignoring punctuation, we counted consecutive eight-word sequences that also appeared in the original evidence. Each draft position counted once. The figures pool all five stories. Different draft lengths and early holds affect the comparison.

The notes reduced shared wording, but V9.5 missed the lost property office’s location. Its accepted ferry draft changed a previous pedestrian boat trial into a ferry trial. Some holds came from valid German inflections that the checks did not recognize.

V9.6 required place names and a pedestrian boat in the trial, allowed selected grammatical alternatives and requested short sentences. It held the ferry story and caught an ID requirement incorrectly applied to inquiries. The workshop retry dropped the baker and the take-home loaf. The harvest retry added an unsupported evaluation. Both passed model review. Neither was approved.

These two runs consumed 1,398.98 Neurons. Each variant ran once. Keep the default writer unchanged. A future test should check the individual claims behind each sentence, especially who must do what and which facts disappeared on retry.

## V10 sentence review, 24 December 2026

We reused the five fictional notes packets with Llama 3.3 70B FP8 fast. Each of the 49 notes has an ID within its story. The writer returns one sentence per ID. The same model in a separate request checks each pair. The last run also applies editor-written conditions for these packets. This is a supervised experiment with known examples. No release was approved.

| Run | Writing calls | Sentence checks | Glossaries | Final reviews | Neurons | Manual / 5 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Initial schema | 5 | 0 | 0 | 0 | 71.35 | 0 |
| Fixed response size | 9 | 9 | 2 | 2 | 1,305.78 | 2 |
| Explicit verdict categories | 8 | 8 | 2 | 2 | 1,092.69 | 2 |
| Revised conditions and limited corrections | 8 | 8 | 1 | 1 | 887.35 | 1 |

All 65 calls used 3,357.17 Neurons. The first provider responses contained empty lists. The next schema required the requested number of rows. Free-text verdicts such as “kein Fehler gefunden” triggered unnecessary changes, so later runs required an explicit verdict. A low cost can reflect early holds.

In the last run, four of 49 sentences were sent for correction across three stories. Two changed. All 45 unflagged sentences remained identical. The figure for repairs and its comparison survived a correction to the conclusion. The story was still six words short. The lost property draft changed a local move into a move to the town. The ferry draft attached a limit to the passengers instead of the route. The model also rejected a supported preliminary estimate.

The workshop alone reached human review. Inspection found the parents registering themselves instead of their children. After the run we added local checks for this distinction and the scope of the ferry limit. Offline inspection flagged both stored sentences. No new model result is implied. The checker remains specific to the prepared claims. A fresh edition with independent review is needed to measure generalization.

## V10.1 editorial follow-up

Human review of the last V10 run found a change of destination, added obligations, misplaced restrictions and a change to the object of an estimate. These cases informed new tests and packet-specific checks. The five revised German texts and 26 vocabulary entries were edited manually for comparison. The repairs packet still reports the first half of 2027 in an edition dated 24 December 2026. Preserve the evidence and hold the article pending a verified correction.

These revisions are excluded from model results. The revised writer and vocabulary instructions have not been benchmarked. General headline and vocabulary hints complement the checks for these five packets.

## V11 dense administrative German, 24 December 2026

We wrote five fictional administrative notices in dense official German: an entrance change at a public pool, a postponed bulky-waste collection, a council order to examine opening a courtyard to bicycles, a deposit-cup return rate and a processing-time statistic with a changed measuring method. They fill the usual slots (two A2, two B1, one B2). The notices carry exact dates, hours, quantities, exclusions and one deliberately ambiguous decision. Llama 3.3 70B FP8 fast received only the notice and the target level. The rubric and any model answers were not shown to it. The author of the rubric also knew the notices, so this is not a blinded rating, and no independent reader test has been run. No article was approved.

| Pass | Calls | Neurons | Outcome |
| --- | ---: | ---: | --- |
| One call per notice for headline, body and terms | 5 | 549.34 | 4 of 5 replies were invalid JSON. The readable body text had 24, 27, 56, 31 and 112 words. |
| Headline and three paragraphs, then terms in a second call | 10 | 769.62 | All replies parsed except one vocabulary reply that hit the 900-token ceiling. Bodies had 38, 56, 74, 78 and 95 words, so 0 of 5 reached the 60–80, 80–120 or 120–150 range. |

Together the two passes used 15 calls and 1,318.96 Neurons without a paid fallback. Splitting the request made the output parseable but not usable. Neither pass shows that unattended generation works.

### What human review found in the second pass

The reviewer compared every sentence, headline and vocabulary entry with the notice.

- **Omissions.** Names, dates, hours, a weekday range, a month and an end point were dropped. A hedge on prior registration and a reference to unchanged services also went missing.
- **Changed scope or boundary.** An inclusive start ("from 6 p.m.") became an exclusive one ("after 6 p.m."). A median was explained as a value that holds for "half of the cases".
- **Headlines.** Four of five headlines named the topic and not the news. One reported the result of a review that the notice only commissioned.
- **Copying.** In the longest B1 text, four of six sentences were verbatim from the notice.
- **Vocabulary.** Of 20 entries, 9 had an example that began with a comma and 15 had no closing punctuation in the definition. Six repeated their own headword and a review that also counted related words found eight. Several definitions explained the wrong sense. One example invented a figure that the notice does not contain. One story had no list.

The local checks of the time flagged the length, one mismatch between a term and the text and a false recurring-deadline warning. They missed the content errors.

### Editorial reference

The five texts and 30 vocabulary entries were then rewritten by hand against the same notices. They are a target for the next generator. They are not a model result, and a clean pass of the automatic checks on them says nothing about the generator.

| Measure | Raw model output | Hand-edited reference |
| --- | ---: | ---: |
| Stories inside the word range | 0 of 5 | 5 of 5 |
| Words in total | 341 | 476 |
| Vocabulary entries | 20 | 30 |
| Entries with a comma-prefixed example | 9 | 0 |
| Definitions without closing punctuation | 15 | 0 |
| Definitions repeating the exact headword | 6 | 0 |
| Terms that do not occur in the text | 1 | 0 |
| Stories without a list | 1 | 0 |

### Defect ledger and the new checks

We turned the review into 54 executable predicates. A predicate states whether one known defect is present in a text. 47 of them fire on the raw output and none fires on the reference. The ledger records which defects the desk hinted at before and after we added the coverage and format checks described in the [editorial guidelines](superpowers/specs/2026-12-20-redaktion-design.md#v11-coverage-and-format-checks).

| Defect class | Defects in raw output | Hinted before | Hinted after |
| --- | ---: | ---: | ---: |
| Omitted fact | 14 | 0 | 7 |
| Changed scope or boundary | 3 | 0 | 1 |
| Headline | 5 | 0 | 1 |
| Wrong sense or explanation | 5 | 0 | 1 |
| Invented content | 2 | 1 | 1 |
| Format (length, punctuation, term mismatch) | 12 | 6 | 12 |
| Circular definition | 3 | 0 | 1 |
| Verbatim copying, style, grammar | 3 | 0 | 0 |
| **Total** | **47** | **7** | **24** |

Read this table as a regression record. The defects come from one review of one run, and we wrote the mapping from hint to defect after seeing the output. It does not estimate how the checks perform on unseen notices. The reference produced none of these coverage hints, so they stay quiet on a faithful rewrite of these five notices.

The remaining gaps are semantic. A hint cannot tell that a word is defined in the wrong sense, that a headline carries no news or that a sentence is copied. A verb requirement for headlines would catch some of the headline cases. It was tried and dropped because nominal headlines are normal in the demo editions and in the guidelines.

### V11 unseen check

The first measurement on notices nobody had reviewed followed the protocol above. One agent wrote five new invented notices, a second wrote easy-German drafts in one quick pass, and a third compared drafts and notices blind to the checks and listed 22 defects. The list was frozen before the checks ran.

The hints pointed at 5 of the 22 defects: three dropped numbers or restriction words, one weakened restriction and one circular definition. They missed all three severity-3 defects (a wrong sense of "werktags", "keine Gebühr" for a narrower fee rule, a headline about record spending for a figure the notice calls of limited use). They also missed changed modality ("soll höchstens" became "darf höchstens"), dropped caveats without a marker word and every headline problem. On the five drafts the number hints raised no false alarm and one restriction hint was a paraphrase.

Two findings changed the code. The draft filter rejected a correct draft because the school year "2027/28" contains a slash. It now accepts that one date pattern and still rejects other slashes. The tip that asks whether a definition manages without its headword fired on 35 of 39 terms, because quick drafts open definitions with the headword. It is advisory and the blind reviewer judged one of them circular, so it carried little information. The tip now ignores the first three words of a definition ("Der Median ist ...", "Im Bürgerbüro bekommen ...") and fires only on a later repeat. On the same drafts it now fires on none, so the one circular definition the reviewer found is no longer hinted (4 of 22 instead of 5). On the raw run it still fires on the definitions that repeat the word later, and the table above drops from 25 to 24.

The earlier table overstates what carries over. On unseen drafts the hints found roughly one defect in four. Human review stays required.

### V11.2 staged run

The first staged generator ran on ten invented notices, the five of V11 and the five unseen ones, with the same Llama 3.3 70B model. It uses five stages: facts with a quoted span and a modality, draft from the facts only, headline written last, learning terms chosen from a candidate list, and one targeted repair per stage. Offline gates check each stage. A fresh agent reviewed every output blind.

The first pass lost six of 39 model answers to JSON that closed a list with a brace. The repair prompt lacked the output format, and the runner kept going after an empty fact list and wrote text about its own task for three stories. These were plumbing faults. We fixed them (a deterministic bracket repair, the format in the repair prompt, a stop on empty facts) and reran only those six stories. The numbers below describe the final ten outputs.

| Measure | V11 raw (5 notices) | Staged run (10 notices) |
| --- | ---: | ---: |
| Inside the word range | 0 of 5 | 7 of 10 |
| Passed every gate | 0 of 5 | 4 of 10 |
| Blind verdict: publishable as is | not rated | 0 of 10 |
| Blind verdict: after small edits | not rated | 8 of 10 |
| Blind verdict: not publishable | not rated | 2 of 10 |
| Severity-3 defects | 5 | 2 |

The raw V11 run was never rated with this verdict scale, and its defect list came from a different review, so compare the columns as a direction, not as a rate. The staged outputs keep the facts far better: on the five set-one notices 4 of 47 ledger defects remain, against 47 in the raw run. The two unpublishable stories show where the design is weak. One dropped the end of the loan period and the other turned numbers from the notice into a start date that the notice does not give. No gate sees that second kind, because every figure occurs in the notice.

The hints found 8 of the 78 defects the reviewer listed, 1 of the 2 severity-3 ones. They also raised 23 tips about examples without numbers and a sentence-length tip on 7 stories, which mostly point at nothing. The pre-set bar (all ranges met, no dropped number or restriction word, no severity-3 defect) was not met, so this design stays an experiment. Every story still needs an editor, which the project accepts for now ("needs human" is a valid outcome).

One more code fix came out of the run: the draft filter treated 22:40 Uhr and 22.40 Uhr as different figures. It now treats them as the same time.

Prompts tuned on these ten notices would no longer be blind to them, so the next trial needs a third notice set. The next experiment is a claim-by-claim check that compares each sentence of the draft with the facts, which costs about one more call per story.

Next measurements should keep the same separation and add more notices.

Two follow-ups came from that run, both offline and tested. The tip "Zahlen belegen" fired on every example with a digit (23 times on ten stories). It now fires only when an example repeats a figure of the story, so a made-up "um 7 Uhr" no longer counts. Re-run on the same ten outputs it fires 9 times, and all 9 copy a figure of the story (for example "400 Becher"). An example that states a fact still gets "Tatsachenbehauptung prüfen". The second follow-up is `scripts/news/sentence-claims.ts`, the offline half of a claim-by-claim check: a model would cite one verbatim span of the notice for each draft sentence, and the gate rejects a span that is not in the notice and any figure or month of the sentence that the span itself does not hold. A figure that only appears somewhere else in the notice does not count, which is the case of the invented start date. It is not wired into any pipeline and has not run against a model, so whether a model cites honestly is untested.

## V11.2 claim check run

The sentence claim gate ran live once, on a third set of five invented notices that a separate agent wrote without seeing prompts or outputs. The prompts were the ones of the staged run plus one claim stage (one call per story: the model cites a verbatim span of the notice for each draft sentence). The gate only reported, it repaired nothing. Prompts, runner and notices were frozen first, and the reviewer's defect list was frozen by checksum before the gate output was read. The run used 35 calls and about 3.4k Neurons.

The generator itself did no better than before: 3 of 5 texts in the word range, 1 of 5 with every automatic check passed, and by the blind verdict 0 publishable as is, 4 after small edits, 1 not publishable. The reviewer listed 58 defects, 2 of severity 3: an invented "vorläufig" and a planned test date taken from the notice's own date. 11 defects were dropped limits or open decisions.

The gate found the second severity-3 defect. The model could not cite a span for the sentence, so it gave an empty one, and the gate reported "Satz ohne Beleg". No other check saw it, because the figure occurs in the notice. That is the only figure or date defect in this set, so the hit rate rests on one case. The gate cannot see an invented word such as "vorläufig" or a dropped limit, and it did not claim to. It also raised 3 false alarms in 2 texts: the model had glued two notice sentences into one span although the prompt asked for a single span, so the span was not verbatim. The pre-set bar allowed one false alarm per text, so it is not met (one text had two). The gate stays offline for now. Accepting glued spans would weaken it against invented combinations, and the set is no longer blind, so it was not changed after the run.

