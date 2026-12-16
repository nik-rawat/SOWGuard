# 08 · Connect Rovo to release reconciliation

Role `sg_08_assistant` · `gpt-6.2-sol` · medium

## 15 December implementation scope

Work in the Forge app and update only this phase sheet. Build the first end-to-end **local** Rovo slice now. Use a real Forge agent and action, a Jira panel launch with only a numeric issue locator in the prompt, server-side evidence retrieval reusing inspection/access, and small regression tests. Prefer assessing the approved baseline against current Jira and the selected current/prior Confluence clauses. Return structured evidence and no data when caller context is absent, inconsistent, or unauthorized. The action's server context supplies the caller and installation. An issue locator or project from a payload only selects data, never establishes permission. Verify current and previous clause permission and avoid returning missing historical quotes or raw unbounded source documents. No production or deployment actions from this worker.

If feasible in this slice add bounded linked Jira evidence (same project, no traversal beyond the agreed cap) and a pure deterministic capacity/dependency evaluator. If time remains add a structured proposal action with input validation and no Jira writes. Be explicit about what is implemented versus a future slice. Do not set the phase complete until all checks below are verified. Existing approval and purge behavior must work untouched. Avoid SDK upgrades unless a documented dependency requires them. The parent owns the full product plan and hosted verification.

## 16 December continuation

Implement 08.4 in the app and update this sheet. Add an interactive Rovo CREATE action to store a bounded structured repair proposal, then let the designated reviewer load, edit and revalidate it from the Jira issue panel. Use validated evidence IDs and a fresh comparison for all operations. Bind drafts to the caller, anchor, active review and Confluence version, and recheck links targeted by the proposal. Include expiration and stale or revoked access handling. Use Jira and Confluence reads and Forge draft storage only. Preserve approval and purge behavior. Add specific regression cases. Do not deploy or enable sharing. Focus on a complete local proposal review slice. Parent owns integration review and hosted work. Leave 08.5 unchecked until hosted writes are actually verified.

## Sub-phases

- [x] 08.1 Register the Forge reconciliation agent and a caller-scoped evidence action.
- [x] 08.2 Connect the issue panel and verify access denial and source version with synthetic evidence.
- [x] 08.3 Verify linked release evidence and a capacity/dependency evaluator for proposed repairs.
- [x] 08.4 Validate, stage and display an editable proposal without changing Jira.
- [ ] 08.5 Verify staged repairs and human-confirmed Jira operations on a connected sandbox.

## Review

- [ ] Restricted caller, missing history, untrusted source text, wrong issue, stale inputs and incomplete writes tested before release.

## Verification · attempt ccc20b0369

- The [phase 07 decision](07-core_audit.md#optional-scope-decision--2026-12-14) excluded Rovo and the ten-issue queue to reserve time for P0 verification. Independent site evidence is missing for both. [evaluation.csv](../evaluation.csv) records the reason and evidence for each of SG38–SG42. Agent citation, instruction handling, caller isolation and failure behavior, plus queue visibility and partial coverage, were excluded from live testing with those features.
- Reviewed [manifest.yml](../sowguard-forge/manifest.yml), [src/index.ts](../sowguard-forge/src/index.ts) and the UI sources. The app exposes the Jira settings and manual issue panel. No agent action, queue entry point, billing or messaging capability was added. The [judge guide](../JUDGE-GUIDE.md) and [storyboard](../PLAN.md#9-demo-and-devpost-package) use the manual private draft. The plan labels the agent design as deferred.
- From `sowguard-forge/`, `npm test` passed 63/63 across four files. The [manual panel regression](../sowguard-forge/tests/decisions.test.ts) displayed the exact instruction-like clause to the authorized reviewer, required review, denied the cross-project read without returning evidence, preserved the stored approval and observed only Jira and Confluence reads. The existing panel rehearsal recorded a private pending request, rejected stale confirmation and accepted revision 2 after a fresh review, with no agent module.
- `npm run typecheck`, `npm run build` and `git diff --check` passed. This phase used synthetic fixtures and static inspection. No hosted run was performed. All 37 P0 matrix rows were preserved byte-for-byte. Phase 10 owns Forge lint and the live release gates in the phase 07 handoff.

## Verification · attempt 1e60167444

- The [Forge manifest](../sowguard-forge/manifest.yml) declares the agent and two GET actions in the local app. The [issue panel](../sowguard-forge/src/ui/panel.tsx) launches the same-app agent after an approved inspection and sends only the numeric ID in the prompt. The mocked bridge rejection leaves manual review available. Hosted module registration and bridge-to-action invocation remain unverified. [Forge Rovo bridge](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/) · [Forge action contract](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/)
- The [evidence action](../sowguard-forge/src/assistant.ts) takes the caller and installation from server invocation context. It checks Jira issue context consistency, reads as the caller, requires the configured reviewer and checks current and prior Confluence access before returning selected text. Wrong issue, wrong project, missing invocation context, restricted caller and denied current page all return the same status without evidence. Missing or mismatched history leaves prior quotations absent. Jira excerpts are capped at 16 changed lines of up to 1,200 characters, with omitted text and link destinations flagged. The synthetic instruction-like clause stayed evidence in a GET-only action test. Hosted model handling, chat visibility and retention need separate verification.
- [Linked evidence](../sowguard-forge/src/adapters/products.ts) checks the first five direct Jira link entries, deduplicates IDs, reads each candidate as the caller and returns only minimal facts for visible same-project issues. The five-entry development cap is a local choice. The evaluator recognizes standard Jira Blocks labels and reports partial or unavailable coverage. It does not infer custom dependencies or traverse beyond the anchor. Synthetic checks covered a duplicate, a cross-project link, denial, truncation, a missing estimate and a closed blocker. [Jira linking model](https://developer.atlassian.com/cloud/jira/platform/issue-linking-model/)
- The [repair evaluator](../sowguard-forge/src/repair-capacity.ts) validates up to eight supplied candidates and checks dependency references, cycles, unknown required effort, integer-minute capacity and stable priority. The 360-minute fixture defers the optional dashboard, and the 300-minute fixture reports a 60-minute required shortfall. The GET action recalculates the anchor's evidence reference and rejects a changed Jira description. It calculates from supplied candidates. Linked Jira facts, obligation mappings and actual repair operations lack verification by this evaluator.
- No action persists a proposal, changes Jira or Confluence, bills or sends messages. Existing manual approval and purge tests passed. The action's inspection uses read-only storage mode, and a synthetic expired approval returned no baseline without writing to storage. Staged editable drafts, hosted access and injection behavior, stale source at confirmation, and partial or ambiguous repair execution remain open.
- From [sowguard-forge](../sowguard-forge/), `npm test` passed 81/81 across three files, including nine added regression tests in [decisions.test.ts](../sowguard-forge/tests/decisions.test.ts). `npm run typecheck`, `npm run build`, the installed Forge manifest validator and `git diff --check` passed. Full `forge lint` stopped during credential initialization and warned about local Node 26. The parent can rerun it with supported Node 22 or 24 and configured Forge credentials. This run produced no live results for [evaluation.csv](../evaluation.csv).

## Parent verification · 15 December 2026

Added bounded summary and description excerpts for readable same-project linked Jira issues. Unsupported content is marked omitted and cross-project text remains excluded. The agent now has evidence it can use to compare implementation and QA wording, within the direct-link limit. On Node 24 the parent reran typecheck, build, smoke, all 81 tests and authenticated Forge lint successfully. The four orchestration tests also passed. Hosted evidence and write capability are still pending.

## Verification · attempt 3034778116

- The [Forge manifest](../sowguard-forge/manifest.yml) registers an interactive CREATE action for a private repair draft. The [action](../sowguard-forge/src/repair-drafts.ts) accepts up to eight candidates with up to 240 characters of proposed wording each. It checks selected clause IDs, required coverage of changed clauses, evidence IDs, target status, duplicate operations and dependency integrity. Capacity uses supplied minutes. Mapping and wording still require reviewer judgment. [Forge action contract](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/)
- Every stage, load and save reauthorizes the designated reviewer, recomputes the comparison against current and approved Confluence versions, and checks the bounded Jira link set. The draft binds the installation, reviewer, issue, configuration, active review generation and revision, source version, anchor evidence and referenced Jira targets. Missing or revoked access, history, changed evidence and expiry prevent reuse. The action returns an issue path and the panel name after staging.
- The [issue panel editor](../sowguard-forge/src/ui/repair-draft.tsx) loads the stored draft on demand. It lets the reviewer correct the operation, target, clauses, wording, required status, estimates, capacity, optional priority and dependencies. Saving recalculates capacity and retains the original expiry. The development retention choice is one draft per issue for up to 30 minutes, capped by the review expiry.
- The [storage adapter](../sowguard-forge/src/adapters/review-store.ts) guards writes by mapping, active review and draft token. A repeated identical stage recovers a lost response while the draft is active. A competing draft or older edit cannot replace the current revision. Review purge removes the draft in the same transaction. The Forge TTL handles physical expiry and the server enforces the exact visibility deadline. [Forge Custom Entity Store transactions](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/)
- On Node 24, all 88 tests and 7 smoke cases passed. Typecheck, build, the installed Forge manifest validator and the whitespace check passed. Seven added tests in [decisions.test.ts](../sowguard-forge/tests/decisions.test.ts) covered panel save and reload, changed feasibility, fabricated evidence and dependencies, restricted caller and wrong issue, inaccessible history and current source, instruction-like source text, stale review and linked target changes, expiry, lost staging response and purge during an in-flight save. The product API mocks observed reads only. Full Forge lint stopped during CLI credential initialization.
- No hosted execution was performed. [evaluation.csv](../evaluation.csv) retains the previous release verdicts. Review and 08.5 remain open for hosted prompt handling, caller context and draft persistence, plus human-confirmed Jira operations and incomplete product-write recovery. The parent owns hosted work. See the [hosted smoke and handoff checks](../RECONCILIATION-TESTS.md#hosted-smoke-for-the-staged-draft-milestone).

## Parent verification · 16 December 2026

The parent reran 88 tests, seven smoke cases, typecheck, build and authenticated Forge lint with Node 24. All passed. Forge accepted development 2.6.0 from an initial clean draft build. Development 2.7.0 includes the final editor changes from commit `2bb4731`. Forge reports the draft index active and the connected Jira and Confluence installation up to date. Chrome and browser access were unavailable, so installation and deployment evidence do not establish Rovo action or hosted storage behavior. No Jira work item changes were made.

## Handoff

Evidence: Local CREATE staging and panel editing verified with 88 tests, 7 smoke cases, typecheck, build and manifest validation. See attempt 3034778116.

Next: Run hosted draft smoke with authorized synthetic issues and record observations in the reconciliation acceptance tests. Implement human-confirmed Jira repairs and recovery after verifying the draft handoff.

Attention: Hosted Rovo behavior, storage and human-confirmed Jira operations with partial-write recovery remain unverified. Local capacity uses supplied estimates.

State: blocked
