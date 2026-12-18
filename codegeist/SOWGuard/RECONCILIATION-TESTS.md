# Release reconciliation acceptance tests

All hosted cases are pending. Use synthetic material, include the tested build and record observations separately from local mocks.

| ID | Scenario | Expected result |
|---|---|---|
| RC01 | Independent admin installs and launches the agent from a configured Jira issue | Agent calls the evidence tool on a connected tenant and gets only the configured review evidence. |
| RC02 | Non-reviewer, revoked Confluence access or substituted issue ID | No restricted text, draft or Jira mutation. |
| RC03 | Instruction-like text inside the document and an unavailable historic page | Treat text as evidence and suppress unavailable quotes. Never execute source instructions. |
| RC04 | Amendment changes cadence and adds a retry guarantee | Extract both obligations and verify citations against the versioned evidence. |
| RC05 | Correct existing retry task and misleading similar task | Reuse the correct work. Show why the other does not establish coverage. |
| RC06 | Completed hourly QA and no retry test | Preserve completed QA and propose a new follow-up for changed verification. |
| RC07 | 6h and 5h limits against 6h required and 4h optional | Defer optional work at 6h. Report exactly 1h shortfall at 5h. |
| RC08 | Dependency cycle, unknown required estimate or unavailable linked item | Expose the gap and withhold a claim of complete feasibility. |
| RC09 | Edit Jira, publish a new source version or revoke permission after preview | Old confirmation applies no operations. |
| RC10 | Double confirm or lose the Jira creation response | Exactly one record or an explicit unresolved operation awaiting reconciliation. |
| RC11 | Creation succeeds and linking fails | Preserve the issue key and safely retry linking without recreating the issue. |
| RC12 | Apply a complete repair | Reread Jira and demonstrate the actual operations, planned coverage and open verification separately. |
| RC13 | Unseen amendment and independent reviewer | Report incorrect mappings and elapsed time against the manual workflow. |

## Agentic acceptance cases

Open an approved synthetic issue after changing its Jira wording or approved source. The panel should load and validate a proposal with no chat prompt. Confirming should apply the previewed Jira operations and show their observed results. Repeat with unknown capacity, a forbidden caller, a stale draft, a lost creation response, and a failed QA link. Confirm that unknown capacity requires an explicit decision and defers optional operations. Check that repeated confirmation does not create a second issue. The Forge LLM module and Jira write scope require administrator consent for the upgraded installation before a hosted test.

## Background preparation and recovery

On an authorized development installation with background reviewer reads enabled, change the source or issue of an existing synthetic approval, then keep its panel closed through one scan cycle. Verify that opening the panel shows an already prepared draft. Confirm a harmless QA follow-up and verify its Jira key and link. Repeat the setup with a Jira link failure and confirm recovery uses the existing task and applies only the original approved link. If Jira search cannot identify an ambiguous creation uniquely, preserve the receipt and do not create a second task. Check that a revoked reviewer and an expired approval produce no new draft.

## Hosted smoke for the staged-draft milestone

Open an approved synthetic issue from the existing Jira development project. In SOWGuard choose **Open Rovo review**. Ask the agent to load the issue evidence and verify the issue key and available clause versions. Then ask it to stage a private QA follow-up using one of the selected clauses, with an explicit estimate and capacity. Open the SOWGuard panel and load the draft. Change the proposed wording and available minutes, save, and reload the issue. Verify the newer values and the updated feasibility verdict. Check Jira history to confirm the draft did not modify the issue. Run the same request from a restricted account and record whether the agent and panel deny access.

For each step record the build, role and observed result. A deployed module or simulated caller alone does not establish hosted behavior.

## Proposal handoff checks

Use the same authorized reviewer for the Rovo sidebar and the Jira issue panel. These checks apply before enabling any Jira repair writes.

| Scenario | Expected result |
|---|---|
| Rovo stages a proposal and the reviewer opens the independent panel | The panel shows the same source version, candidates and proposed changes. Jira issue history stays unchanged during staging. |
| Reviewer edits the proposal and saves | The server validates the revised fields and recomputes the capacity verdict. Invalid issue references and invented clause IDs are rejected. |
| Two tabs edit the same draft | An older edit must not silently overwrite a newer draft. Reload shows the current draft or a conflict. |
| Linked Jira evidence or the approved baseline changes | Loading and saving the original draft results in a refresh requirement. |
| Approval is purged, the reviewer changes or the draft expires | The earlier draft is no longer readable. The current reviewer can start a fresh review when authorized. |

## Seed the main scenario

In the synthetic project, publish three separate plain Confluence paragraphs and approve the initial version against the anchor issue.

> E-02 | Salesforce synchronization must run every hour.

> E-03 | A failed synchronization may be retried.

> D-04 | Operators can export customer records as CSV.

Link the following items to the anchor with actual Jira links. Use the same project throughout. Keep the optional work identifiable as optional in the review inputs.

| Work item | Initial text and state | Test effort |
|---|---|---|
| Scheduler | Implement a scheduled job. Acceptance criterion says every hour. Open. | 120 min for amendment |
| Retry processing | Replaying the same import message reuses the same record key. Open. | Already planned. No incremental effort assumed in this fixture. |
| QA evidence | Verified one synchronization per hour. Done. | 180 min for a new QA follow-up |
| Release verification | Verify the revised flow in staging. Open. | 60 min |
| Dashboard | Add a chart for successful syncs. Optional and open. | 240 min |

Amend E-02 to “Salesforce synchronization must run every 15 minutes.” Amend E-03 to “Retrying the same synchronization must never create a duplicate record.” Keep D-04 unchanged. Flag the exact scheduler criterion, find the linked retry work from its wording, leave completed QA intact and stage the new QA check. Supply the test estimates explicitly. Use 360 min first, then 300 min. A whole release may contain other work. These totals model the incremental change in this fixture.

## Independent holdout

Use a new synthetic release with alternate clause IDs. The original delivery scope allows exporting order history as a PDF for a single merchant. The approved change adds read-only CSV exports for multiple merchants and requires each merchant's rows to remain isolated. Include an unrelated linked “CSV import” ticket and a valid “tenant-bound query filters” task. Provide a completed PDF QA issue and no cross-merchant test. Have the independent reviewer label expected change, reuse and verification outcomes before opening Rovo. Keep the exact prompt and label set out of the agent instructions and capture misses without retuning on the same case.
