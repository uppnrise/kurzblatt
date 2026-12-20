# Acceptance criteria and test cases

[Product design](2026-12-20-kurzblatt-design.md) · Automated checks complement manual release review.

## Test data and method

Use original fictional German texts, a controllable Berlin clock, a local substitute for the language service and separate browser profiles. A valid standard edition contains five distinct events, five texts (A2, A2, B1, B1, B2), two recurring word senses and two different senses of the same word. Also prepare a partial edition, a day without an edition, historical year boundaries and a corrected edition for the same day.

Rule tests check data and state transitions. Integration tests build a real static edition under the project subpath. Browser tests check visible outcomes. Language quality, usage rights, installation and physical device features require additional manual inspection. A successful build alone grants no editorial approval.

## Reader test cases

| ID | Requirement | Action | Expected outcome |
| --- | --- | --- | --- |
| L01 | P01, P03 | Start with a fresh profile at 320 px width | First A2 sentence visible without interaction, sign-in or an installation dialog. |
| L02 | P01, P02 | Open each story from the day overview and reload | One matching level label, text and reading time per story. No level switcher. |
| L03 | P03 | Try going back at the start, then advance by key, swipe and button | No wraparound at either end, one change per action and predictable focus. |
| L04 | P03 | Scroll vertically, select text and use arrow keys in a dialog | No unintended navigation. |
| L05 | P03 | Finish the last article, reread and close early | Quiet ending, repeat reading available, no reminders. |
| L06 | P04 | Open and save two senses of the same word | Correct definition, inflection and two German examples per sense. No duplicates on repeat. |
| L07 | P04 | Reload saved words, remove one and undo | Correct entry with original link restored. Unrelated keys unchanged. |
| L08 | P04 | Start, pause and resume audio, adjust speed and change articles | One German voice, no overlapping audio, playback stops on article change. |
| L09 | P01, P04 | Disable local German voices and storage access | German notices, usable session, no remote speech service. |
| L10 | P05 | Navigate from December to January and open February 2028 with leap day and a missing edition | Monday first, correct days, no empty links, correct daily edition. |
| L11 | P03, P05 | Read the second story, open an older link with a level parameter and return home | The old parameter is ignored and progress remains intact. |
| L12 | P01, P10 | Inspect all pages including empty states, errors and accessibility aids | Clear German throughout, nine possible topics, no translations or editorial images. |
| L13 | P03 | Use keyboard only and a screen reader, 200 percent zoom and dark mode | Dialog closes, focus returns, all controls have labels, text remains fully readable. |
| L14 | P03, P05 | Disable JavaScript and load a historical link directly | The assigned text, sources and navigation links remain usable. |

## Content and operations

| ID | Requirement | Test condition | Expected outcome |
| --- | --- | --- | --- |
| R01 | P02, P05 | Build a valid trial edition twice | Same order and paths, no model request, five texts with the required level mix. |
| R02 | P02 | Omit the level, mismatch the heading, add another text or exceed a level quota | Each variant fails with file, field and reason. |
| R03 | P02, P04 | Supply an ambiguous word, incorrect occurrence index or overlapping annotation | Only unambiguous references to an existing sense and level pass. |
| R04 | P02 | Present a planned event as confirmed, change a number or unit | Review report flags the discrepancy. Withhold approval until reliably resolved. |
| R05 | P05 | Use umlauts, colliding titles and a subsequent headline change | Unique normalized filenames and stable existing links. |
| R06 | P02, P10 | Provide two sources for the same event and five different categories | Event appears once. Favor an appropriate variety of topics. |
| R07 | P07, P09 | Missing license, expired review or blocked redirect | No import, transfer to the model or public storage of the material. |
| R08 | P07 | Exhaust the free quota and simulate one invalid model response | Limited correction attempt only with sufficient headroom. No switch to paid services. |
| R09 | P07 | Start two concurrent runs and retry after interruption | At most one edition and one open proposal per date. Existing content remains intact. |
| R10 | P07 | Test daylight saving changes, month end and alternate-day scheduling | Correct Berlin date and consistent calendar cadence. |
| R11 | P08 | Simulate D, D+13, D+14 and an old open proposal | Manual on D and D+13. New run on D+14 automatic if eligible. Old proposal remains manual. |
| R12 | P08 | Omit D, activate a critical block or provide no approved pilot publication | No automatic publication. |
| R13 | P02, P08 | Provide three eligible stories, then none | First show a labeled three-story edition, then retain the last valid edition with its real date. |
| R14 | P08, P09 | Simulate failures before and after deployment | Previous revision stays live or is restored. Retry without regenerating text. |
| R15 | P09 | Test an external contribution and manipulated input | No production secrets exposed, prohibited content blocked, no write access to production. |
| R16 | P05, P09 | Test withdrawal and factual correction | Archive, attribution, links and offline resource list match the approved revision. |

## Offline operation and project path

| ID | Requirement | Test | Expected outcome |
| --- | --- | --- | --- |
| O01 | P06, P09 | Launch the installed app from the home screen on Android and iOS | Entry within the project, correct icon. Main site remains independent. |
| O02 | P06 | Enable airplane mode after confirmed storage and restart the app | All five articles at their assigned levels, definitions and saved words available. |
| O03 | P06 | Interrupt a new edition download | Previous complete edition still readable offline, no mixed data. |
| O04 | P06 | Exhaust storage or clear cache and open an older article offline | Accurate status and a way back where local content permits. |
| O05 | P06, P09 | Test a same-day correction with two open windows and unrelated caches | Update without data loss. Other storage areas untouched. |
| O06 | P05, P09 | Test home, archive, deep link and 404 under /kurzblatt/ | No broken project links or unintended requests to the site root. |

## Measurement and release

- Measure the production build with a cold cache on the home page, article and monthly archive. Run each three times under identical mobile test conditions. Record medians, individual results, tool version, screen size and network profile. Target Lighthouse scores of at least 95 each for performance, accessibility and SEO. Keep LCP below 1.5 s, CLS below 0.1 and initial JavaScript below 30 KiB gzipped.
- Aim for interaction times below 200 ms on a physical mobile device for the word dialog and article changes. Report lab measurements separately from actual field data. Add no visitor tracking for measurements.
- Test current stable Chromium, Firefox and WebKit browsers. Also test installation, speech and offline operation on physical Android and iOS devices. Test keyboard navigation and at least one screen reader. Complement automated results with visual inspection.
- Before release, document each relevant case with revision ID, date, environment, result and deviations. Critical issues involving rights, meaning, costs, data loss, project path or approval block launch. Record the cause and decision for missed performance targets.
- After the pilot, evaluate counts of reviewed and deferred articles, corrections by level, topic coverage, quota usage and deployment errors. Avoid inferring learning outcomes from page views.
