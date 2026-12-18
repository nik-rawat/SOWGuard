# SOWGuard release reconciliation

**Decision · 15 December 2026.** Build for the delivery lead at a fixed-price software services firm. Given a reviewer-identified Confluence amendment and Jira release anchor, find delivery and QA work affected by the amendment, propose a feasible repair, then show the changes actually applied to Jira. This is the active extension to the [verified manual baseline](PLAN.md). The development build of the manual flow is evidence for approval mechanics only.

## Implementation status

The Forge app has a Jira panel launch, a permission-checked evidence action and an advisory capacity action. Development 2.5.0 introduced those capabilities. Development 2.7.0 adds an interactive staging action and a panel for loading, editing and revalidating one private proposal per issue. The draft uses a 30-minute lifetime and a revision token. Anchors and selected Jira targets must still match current evidence. The Jira issue history is unchanged by this draft workflow. Development 3.0.0 adds automatic proposal preparation on panel open, a confirmation step and Jira execution with read-back. The sandbox has been upgraded. The full hosted workflow still needs a synthetic run. See [phase 08](phases/08-assistant.md) and the [hosted smoke checks](RECONCILIATION-TESTS.md#hosted-smoke-for-the-staged-draft-milestone).

## Agentic workflow

The reviewer opens the configured Jira issue to see a recommendation. When the scope differs from an approved baseline, Forge should gather current evidence, generate a bounded proposal, validate it, and put it in the panel automatically. Rovo chat remains available for questions. The reviewer decides whether to allow the plan and can edit it if the proposal needs correction. Confirmed execution, reconciliation and reporting belong to the app.

The automatic preparation path runs within the reviewer’s Jira session and uses Forge LLM. If capacity or an incremental estimate is unavailable, show it as unverified and ask for a decision only where the uncertainty matters. This preserves the current reviewer’s access checks. The current branch also adds a five-minute schedule that checks three approved issues per run. It pages by stored review key, uses the configured reviewer for permission-checked Jira and Confluence reads, and skips approvals with an execution receipt. It reuses current drafts and publishes proposals only to Forge storage. Offline reviewer reads require a separate installation upgrade. The schedule has no Jira write impersonation permission. [Forge LLM module](https://developer.atlassian.com/platform/forge/manifest-reference/modules/llm/) · [Jira events](https://developer.atlassian.com/platform/forge/events-reference/jira/)

## Product scope

Jira Planner already turns specifications into sequenced work with acceptance criteria. ScopeDebt and ScopeProfit advertise baseline comparison, scope impact and change workflows. SOWGuard focuses on reconciling a changed, explicitly identified commitment against existing implementation and test work. It verifies which repairs were applied and which obligations still need delivery or QA evidence. This wedge needs customer validation. [Jira Planner](https://www.atlassian.com/blog/jira/introducing-jira-planner) · [ScopeDebt](https://marketplace.atlassian.com/apps/846441685/scopedebt) · [ScopeProfit](https://marketplace.atlassian.com/apps/4226574581/scopeprofit-for-jira)

| User | Job |
|---|---|
| Delivery lead | Approve the amendment as a planning input, compare repair options, confirm the chosen changes |
| Engineering lead | Supply estimates for proposed work, validate dependencies and confirm remaining capacity |
| QA lead | Verify that each changed obligation has a specific acceptance test and mark when evidence exists |

The hackathon workflow uses a single Jira project and anchor issue, a mapped Confluence page, one accepted baseline and an explicitly selected target version. Read up to eight work items total via Jira relationships or reviewer-selected links on the anchor. Keep the supported link types and traversal depth visible. Additional pages, other projects and invisible work are outside the evaluated set. Coverage claims apply to the inspected set. Internal SOWGuard approval records what the reviewer accepted for planning. The user determines which amendment has commercial authority.

## Experience and demonstration

1. Open the issue for review. The panel detects a changed approved scope and prepares the proposal automatically. The optional Rovo chat launcher receives an issue locator.
2. Rovo extracts proposed obligations, follows supported Jira links and attaches verifiable source references. Render rows for **Covered**, **Conflicts**, **Needs work**, **Unverified** and **Outside inspected set** as applicable. Each row opens its evidence. A lead can correct a mapping or exclude an optional change.
3. The panel previews the Jira operations and shows mandatory and optional effort. Show sources for estimates and capacity. Missing required data produces **Capacity unverified**. Show the mandatory shortfall when known. Offer a feasible subset of optional work and explain what was deferred. With unverified capacity the reviewer can explicitly approve the required work and its dependencies. A known shortfall blocks execution.
4. The lead confirms the exact patch. Show **Applied**, **Already applied**, **Needs refresh**, **Pending recovery** or **Failed** for each operation. After rereading Jira, show planned work and completed verification separately.
5. Demonstrate the same amendment with a lower capacity and a work item edited after preview. Then repeat with an unseen amendment and a misleading Jira match.

### Synthetic example

| Input | Testable result |
|---|---|
| Confluence v1 allows hourly sync. The reviewer selects v2 requiring 15-minute sync and no duplicate records after retries. | Rovo proposes two obligations and cites the exact clause versions. |
| Scheduler criteria still say hourly. A linked retry ticket already has deduplication criteria. The completed QA ticket checks only hourly sync. | Update the open scheduler criterion, reuse the retry ticket, and create a follow-up for frequency and retry verification. Retain the completed QA record. |
| Lead supplies 2h scheduler, 3h QA, 1h verification and 4h optional dashboard. | At 6h capacity the mandatory work fits and the dashboard is deferred. At 5h there is a 1h mandatory shortfall. No complete plan can be applied. |
| Jira or Confluence changes after preview. | Old confirmation is rejected before the first write. A fresh preview shows why the plan changed. |
| Jira succeeds in creating the QA item but fails linking it. | Keep the issue key, show the link as pending, retry the link only and verify the final pair. |

## Implementation design

### Evidence and authorization

- Reuse existing manual inspection and source verification. Recheck actual caller identity, Jira project membership and permissions, same-site Confluence access and configured reviewer for every sensitive read and write. Treat model inputs as locators. Resolve issue IDs and resource permissions server-side. Prefer current-user API authorization without app-level elevation.
- Represent evidence with a server-issued reference, source type, issue ID or page ID, version or digest, exact bounded excerpt and destination link for reviewers. Rovo sees only the input allowed for this operation. A missing historical source blocks claims about old wording. A denied, truncated or unsupported linked item remains unknown. Keep document instructions in the evidence data rather than agent instructions.
- Bind short-lived draft state to installation, caller, configuration generation, Jira anchor, selected page versions, review revision and inspected inputs. The persistent record should contain only the fields needed to render or recover the proposal. Decide retention, purge and logging before handling real inputs. Use synthetic evidence for development.
- Authorize each linked read before passing excerpts into model context. Verify destination visibility before copying excerpts into Jira, or store only safe issue wording and an access-checked reference. Do not put clause text or credentials in the launch prompt.

### Rovo actions and plan evaluator

| Action | Work and output |
|---|---|
| Load release evidence | Return the permitted baseline, amendment, candidate Jira work and evidence IDs. Bound excerpt length, item count and traversed relationships. |
| Evaluate repairs | Validate the proposed obligation mapping and operation schema, reject unsupported changes, check reference integrity, and return coverage and scheduling gaps. |
| Stage repair proposal | Store a validated draft with an expiry and review link. Jira writes happen through the authenticated confirmation resolver. |

Rovo maps changed obligations to Jira evidence and proposes the operations. Forge validates allowed operation types, mandatory coverage, target status, duplicate operations and dependency cycles. Use integer minutes from Jira estimates or explicit lead input. Keep a single capacity pool, reject unknown required effort as unverified and reserve all mandatory effort before selecting optional work. For the first evaluator, process optional candidates by priority then stable ID. Include a candidate only when its full dependency set fits the remaining limit. Original feasibility inputs can come from the conversation in the local prototype. Bind them to explicit reviewer confirmation before execution. A test can check the same answer regardless of Rovo prose. Capacity here measures total effort against a supplied limit. It does not predict completion dates or staffing availability.

### Confirm, apply and verify

- The initial implementation appends a clearly labeled criterion on an open issue, creates a QA follow-up in the configured project, and links to existing work. Resolve work type and link type from Jira metadata. Preview the actual text and link direction. No status transitions, automatic approvals, estimate edits, contract publication or client messaging in this slice.
- Reauthorize and reread selected Jira work and source versions before writes. Reject stale or already consumed previews. Use durable operation IDs and a conditional execution record to stop simultaneous confirmations from applying a plan twice. Jira endpoints are separate calls. Journal each result, recheck remaining targets, and mark partial completion when a later step fails.
- On a lost creation response, search Jira for the operation marker and reuse a uniquely identified QA issue. Jira search can lag. If the result remains ambiguous, stop and show the receipt for review. An ambiguous create is never repeated automatically. For links, reread both directions before retrying. After writes, recompute the coverage view from current evidence and distinguish execution success from implementation and QA completion.
- Use the hosted Forge Rovo agent with documented actions. Do not depend on a direct Rovo invocation API or a conversational return value in the app. Staging provides the handoff to the panel. Forge restricts mutation actions in automation-triggered agents. Native assignment, reusable skills and Teamwork Graph can follow after the main path works on a fresh site. [Rovo agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) · [Forge actions](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/)

## Engineering handoff

From `sowguard-forge/` use Node 24, run `npm run typecheck`, `npm run build`, `npm test` and `forge lint`. For hosted QA first open an approved issue in the Jira panel, launch the same-app Rovo agent, and verify the action was called and returned the issue key and selected source version. Repeat with an unapproved issue and an account other than the configured reviewer. Check the browser sidebar for the real operation result and confirm that the manual panel still works when Rovo is unavailable. Never substitute a mocked action result for the hosted run.

Instrument action duration, bounded link count, omitted evidence, proposal validation failures and confirmed write outcomes. Record identifiers and counts in diagnostics. Keep user content out of logs. Enforce a small fan-out for interactive reads, fetch each candidate once and avoid polling the model from the panel. Measure warm and cold latency plus request counts in the judge-sized scenario before promising responsiveness. Revisit the scope and rate limits before increasing breadth.

## Build sequence and release evidence

| Target IST | Deliverable and proof |
|---|---|
| 15–16 December | Agent launches from Jira, calls the evidence action with real caller context and returns current or historical evidence to the reviewer only. Confirm how a second site enables Rovo and links Confluence. |
| 17–18 December | Bounded linked work, structured proposal, deterministic capacity check and review panel. Author unseen cases before tuning. |
| 19 December | Confirm one repair in Jira. Check duplicate confirmation, ambiguous timeout, stale preview, restricted target and partial failure. Verify final Jira state. |
| 20–21 December | Independent installation and unseen amendment, followed by a public recording under five minutes and submission package. Target 21 December at 18:00 IST. Official submission deadline 23 December at 01:30 IST. [Codegeist rules](https://codegeist2026.devpost.com/rules) |

Judge go/no-go evidence includes one safe hosted write, correct handling of a misleading match, zero unauthorized evidence, no duplicate write, a successful fresh-site install, and a timed baseline comparison. Compare the assisted workflow to manually reading Confluence history and linked Jira tickets. Share actual elapsed time, reviewer corrections, missed obligations and sample size. For a customer pilot also track the proportion of amendments that changed a delivery decision, unresolved coverage and review time. Avoid revenue or margin savings claims without measured evidence.

Keep the [manual acceptance matrix](evaluation.csv) as historical and regression evidence. Record the new workflow separately in [reconciliation acceptance tests](RECONCILIATION-TESTS.md). The deployment and sharing steps in [phase 10](phases/10-release.md) remain open. Only demonstrate functionality verified on the candidate.
