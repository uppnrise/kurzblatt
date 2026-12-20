# Generation and publication

[Product design](2026-12-20-kurzblatt-design.md) · P02, P05, P07–P09

## Current manual workflow

Prepare the Markdown locally, validate the fixed level of every story and review the edition before any publication. Scheduled generation remains disabled until provider access, cost measurements and release approval are available. The following schedule applies only after activation.

## One schedule

Use exactly one scheduled GitHub Actions trigger. Target 06:17 daily in Europe/Berlin, including daylight saving time. Delays are possible. Capture the actual Berlin calendar date at run start and keep it even if the run crosses midnight. For an alternate-day schedule, use the number of calendar days since a fixed start date modulo two. This avoids consecutive editions at month boundaries. On off days, exit before any step that incurs costs or consumes quota.

Manual catch-up follows the same process and checks. Specify a past target date explicitly. Never backdate stories based on later sources. Do not publish for future dates. Keep the last edition visible after a missed run. Check the status of [scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows) after prolonged inactivity.

## States and transitions

| Step | Input and outcome | When to stop or divert |
| --- | --- | --- |
| 1. Lock the daily run | Use a shared lock for scheduled and manual generation. Read the main branch and existing proposals. | If an edition or open proposal exists, exit cleanly unless explicitly correcting it. |
| 2. Select material | Use only approved sources. Check dates, rights, events and duplicates. Keep backup candidates. | No suitable story. |
| 3. Check facts | Record core facts and details with precise references. Hold conflicting reports. | Contradiction, unclear license or insufficient evidence. |
| 4. Generate text | Assign a single level and prepare terms and examples. Generate one text per event. Skip filled levels before any request and charge each attempt to the budget. | Insufficient headroom or missing level. |
| 5. Validate content | Check structure, names, dates, numbers, units, certainty and references. | Attempt one targeted correction, then try a replacement candidate. |
| 6. Assemble the edition | Require two A2, two B1 and one B2 story for a complete edition. Order by level, preserving priority within each group. Label smaller editions and never exceed a level quota. Check references, links and a trial build. | No valid article or failed overall validation. |
| 7. Approve | Open a pull request or automatically integrate validated changes according to the active mode. | Conflict, blocked source or failed check. |
| 8. Deploy | Rebuild the approved revision, check the Pages artifact and publish it. | On failure, keep or restore the previously deployed revision. |

A single source failure need not block all other sources. For timeouts or transient failures, retry at most twice with a delay. Never retry a rejection, missing permission or exhausted quota. Limit error summaries to the phase, category, count and affected ID.

## Pilot and transition

After the trial, the operator records the first production calendar day D in Berlin. If D is missing, manual mode stays active. From D through D+13 inclusive, create proposals only on a separate branch. For example, if D is 1 March 2027, the pilot covers 1–14 March. The first new daily run eligible for automatic publication is 15 March.

**Important** A pull request in a public repository is already publicly visible. Complete all rights, security and minimum quality checks before opening it. Manual approval controls publication on the website. Drafts that must remain confidential before review require a private review location.

- Create one proposal per date listing sources, word counts, new senses, deviations, estimated consumption and check results. The reviewer reads each story at its assigned level, checks sources and examples, and merges the reviewed revision. A deliberate merge by the operator suffices for a single-maintainer project.
- Changes after review require a fresh review of the latest revision. After rejection, no replacement may go live without review. Open pilot proposals remain manual after day 14. Late approvals add older dates to the archive without replacing a newer edition.
- Starting on D+14, publish new editions automatically if the pilot included at least one reviewed publication and no critical issue remains open. Critical issues include unresolved rights, fabricated core facts, broken checks and uncontrolled costs. Return to manual mode when blocked. A switch allows the operator to pause or require manual approval at any time.
- Automatic mode may change only content files. System changes, new source approvals, rights changes and retrospective corrections remain manual. Automated checks can miss false claims. After the pilot, spot-check at least one edition per week.

## Operations and recovery

Keep generation and deployment separate. After successful automatic integration, the run explicitly invokes deployment. After a manual merge, the updated main branch triggers deployment. Deploy each approved revision exactly once. Avoid relying on an additional push event from the automation account. Confirm the revision is still current before publication. Serialize concurrent deployments.

Review external contributions with read-only access and no production secrets. Limit write permissions to steps that require them. Grant deployment only the necessary Pages permissions. Pin actions and tools to verifiable versions. Never publish from external branches. Provide API access only through a protected secret during generation.

| Incident | Response |
| --- | --- |
| Commit succeeds, deployment fails | Rebuild and deploy the existing revision without another AI generation run. |
| Error after deployment | Pause deployment, redeploy the last known good revision and review a corrective commit. |
| Factual error | Review the affected story and its examples. Publish the correction with date and reason at the same URL. |
| Rights complaint | Suspend the source, remove affected content from the edition and offline package, and rebuild the archive. Where permitted, show a neutral withdrawal notice at the old link. Assess history, public copies and further obligations separately. |
| Source outage | Use valid alternatives. Display the actual count for a smaller edition. Never create an empty edition. |

A withdrawn article may remain visible on disconnected devices until the next successful update. Withdrawal cannot reliably erase copies already distributed. Explain this limitation in the operator information.
