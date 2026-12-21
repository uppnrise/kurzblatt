# Sources, rights and operating limits

[Product design](2026-12-20-kurzblatt-design.md) · P01, P07–P10 · Reviewed as of 20 December 2026

## Starting position

This draft approves no sources. Public Git history, a public pull request and a website are separate distribution channels. Editors must review rights before the first public commit. Linking to a source or having a model rephrase it cannot substitute for permission.

| Candidate | Specific material to review | Trial decision |
| --- | --- | --- |
| [Destatis GENESIS-Online](https://www.destatis.de/DE/Service/Impressum/copyright-genesis-online.html) | Designated datasets under Datenlizenz Deutschland – Namensnennung 2.0 | Verify table ID, reference date, attribution, license link and changes. Coverage does not automatically extend to press releases. |
| [European Commission, Digital Strategy](https://digital-strategy.ec.europa.eu/en/pages/legal-notice) | EU-owned content under CC BY 4.0 | Check exceptions on each page. Credit the creator and title, link to the original and license, and describe adaptations. Exclude logos and third-party media. |
| [Tagesschau](https://www.tagesschau.de/infoservices/rssfeeds) | General news service | Block the standard feed for this public reuse. Review explicitly licensed items separately. |
| [Deutschlandfunk](https://www.deutschlandfunk.de/rss-angebot-102.html), Nachrichtenleicht, Deutsche Welle | Availability of a feed or podcast | Block until the intended use has undergone a specific review. |

The candidates have yet to demonstrate coverage of all nine topics or five suitable events per day. The pilot must reveal any gaps. Seek additional licensed primary sources for underserved topics. Never fill gaps by copying unchecked material.

[Section 87g UrhG](https://www.gesetze-im-internet.de/urhg/__87g.html) and [Section 23 UrhG](https://www.gesetze-im-internet.de/urhg/__23.html) are starting points for reviewing the use of facts and adaptations. Also review contracts, database rights and third-party rights. Block the source and seek qualified advice if the legal position is unclear.

## Evidence required before inclusion

1. Editors record the provider, exact collection, permitted endpoints, terms, effective date, attribution and exceptions according to the [data contract](2026-12-20-daten-design.md).
2. Assess automated retrieval, volume limits, adaptation, transfer to the model, public reuse and archiving separately. Obtain written permission where needed. Limit approval to explicitly reviewed paths.
3. Check a sample story and its source block on the website, in the repository and offline. Preserve license notices even when shortening text.
4. Repeat the rights review immediately when terms change and otherwise within 90 days. An overdue review stops new imports. For existing publications, review the rights in effect when the material was acquired.
5. Keep raw texts, credentials, personal review notes and full model logs out of commits and public workflow logs.

Before public launch, clarify who is responsible, how to contact them, legal notice requirements, editorial responsibility, privacy, access to device storage and AI labeling for the actual service. Make required information accessible in German. Never copy private addresses from Git profiles. This draft grants no legal clearance.

## Cost trial

Target €0 in additional recurring costs. Use only free allocations and the existing domain. No automatic plan upgrades, paid fallback APIs or reader-triggered model requests. At the review date, the [Workers AI documentation](https://developers.cloudflare.com/workers-ai/platform/pricing/) lists 10,000 Neurons per day in the free allocation. Before the trial, check the plan, current model, availability, fees, data processing and actual remaining allowance.

**Measurements per run**

| Metric | Record |
| --- | --- |
| Input | Date, model ID, prompt version, source count, eligible event count |
| Volume | Five texts across five events (two A2, two B1 and one B2), number of new word senses and level-specific definitions |
| Consumption | Input and output units per step, Neurons before and after, retries, runtime |
| Quality | Deviations by level, rejected articles, correction time, correct attribution |
| Operations | Remaining allowance, usage by other projects, build time and site size |

Measure three representative trial editions separately. Start one with an empty dictionary, reuse entries in another and test a deliberately invalid response with a limited correction attempt in the third. Use only authorized inputs. Count failed attempts. As a suggested buffer, budget at most 80 percent of the daily allowance available to this project. Check the response length cap and estimated cost before each model call. Stop requests if usage is unknown or the remaining allowance is insufficient.

**Decision** Run daily if quality and headroom are adequate. Otherwise reuse existing senses first, shorten inputs and eliminate unnecessary repetition. Running every other day reduces frequency but leaves the daily limit unchanged. If a single edition exceeds the daily limit, reduce volume per run or review another free provider before switching. Full daily operation requires measured evidence.

## Publication safeguards

Treat source material and model output as untrusted data. Fetch only approved HTTPS endpoints and expected formats. Recheck redirects. Set size limits and timeouts. Ignore external instructions. Give models no publication tools or credentials. Validate results as text and reject executable content, image requests and arbitrary URLs. Load no analytics scripts, advertising networks or remote fonts. Account for connection data collected by the host in the privacy notice.

## Eurostat research pilot

Reviewed 20 December 2026 for local research. The [Eurostat notice](https://ec.europa.eu/eurostat/help/copyright-notice) allows attributed statistical reuse subject to exceptions and item-specific restrictions. The pilot uses only the German series in [UNE_RT_M](https://ec.europa.eu/eurostat/databrowser/product/page/UNE_RT_M) from the [fixed statistics endpoint](https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/une_rt_m?lang=DE&geo=DE&unit=PC_ACT&sex=T&age=TOTAL&s_adj=SA&freq=M&lastTimePeriod=6). It excludes prose, media, logos and other providers. Retain the linked data code, DOI, date of access, description of changes and disclaimer. Recheck the individual terms before broader use.

The adapter expects monthly, seasonally adjusted German data for all ages and sexes as a percentage of the labour force. Request the last six periods and skip trailing unavailable observations. Hold the packet on an unexpected dimension, provider, unit, flagged observation, missing comparison month or latest observation older than 120 days. This research window is separate from editorial freshness.

The table timestamp describes the dataset. Leave the publication time unknown. Before live use, identify the corresponding dated release, verify the comparison and definitions, check rights for the intended channels and record approval separately. No scheduled ingestion, AI transfer or publication approval follows from this pilot.

## Destatis discovery pilot

Reviewed 21 December 2026. The [official RSS directory](https://www.destatis.de/DE/Service/RSS/RSS_Einfuehrung/_inhalt.html) points to the German press feed. Use the [canonical channel](https://www.destatis.de/SiteGlobals/Functions/RSSFeed/DE/RSSNewsfeed/Aktuell.xml) directly. A local editor may opt into one read at startup. Keep only the title, timestamp and original press link in memory for 24-hour discovery. Drop duplicate URLs, future timestamps and off-path URLs. The endpoint can label XML as HTML. Validate the RSS channel strictly and render plain text only. A matching headline is a lead for manual investigation.

The [general copyright notice](https://www.destatis.de/DE/Service/Impressum/copyright-allgemein.html) covers material when Destatis owns the copyright and holds sole publication rights. For each prospective item check the actual notice, authorship, partners, exclusions and linked data. Record Statistisches Bundesamt (Destatis), exact document and URL, retrieval date and any edits or calculations. Exclude third-party media and joint releases pending separate review. GENESIS has additional terms. The desk does not fetch the linked articles, retain excerpts, forward them to AI, authorize Git storage or approve public use. Confirm separate event identity across providers before including a story.
