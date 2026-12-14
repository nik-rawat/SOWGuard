# 07 · Investigate core failures before optional work

Role `sg_07_core_audit` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 2, 5, 8. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [03](./03-integration.md) · [04](./04-comparison.md) · [05](./05-decisions.md) · [06](./06-interface.md)

## Sub-phases

- [x] 07.1 Trace the production code paths behind the main judge scenario. Compare expected and observed coverage with evaluation.csv.
- [x] 07.2 Reproduce permission, unsupported content and concurrency risks using synthetic accounts or isolated tests.
- [x] 07.3 Fix release-blocking defects in the owning code with focused regression tests. Re-run core checks and identify untested live assumptions.
- [x] 07.4 Decide whether Rovo fits the remaining time and whether the project list is cut. Hand phase 08 a precise scope and constraints.

## Exit test

Record reproducible core test results, list every outstanding live gate for phase 10 and make a dated Rovo and queue decision. Never defer an observed core failure as a feature cut.

## Last-minute review

- [x] A green mock test is insufficient evidence of real Forge permission or transaction behavior.

## Local audit · 2026-12-14 · 55f750b98f

Paths below start in `sowguard-forge/`. Run with lockfile dependencies installed, Node 26.13.0 and Vitest 5.1.2. All evidence here is synthetic. The resolver tests use the installed SDK's filters with an in-memory transaction emulator, mocked product responses and simulated UI controls.

- Baseline `npm test` passed 59/59. Added three probes in `tests/decisions.test.ts`. Reproduce with `npm test -- tests/decisions.test.ts -t 'SG18 rejects|SG30 honors|SG15 rejects'`. Before fixes, two failed. After fixes, all three passed.
- SG18 returned an OK preview for D-04 alone after E-02 disappeared from a two-clause approval. In `src/decisions.ts`, capture now enforces the panel's replacement count on preview and commit. Direct acceptance and exception previews reject the reduced selection and retain revision 1. Explicit E-03 replacement still succeeds.
- SG30 treated historical HTTP 429 as missing history. Evidence now propagates throttling. With Retry-After 19 the panel clears the approval and disables Recheck. An initial broader change also blocked fresh review on substituted history. Narrowing propagation to throttling restored SG19 quote suppression and explicit review.
- SG15 added an unsupported table after preview. Commit failed closed with format guidance and revision 1 intact.
- Final `npm test` passed 62/62 across four files. `npm run typecheck`, `npm run build` and `git diff --check` passed. `forge lint` initially stopped at missing registration and warned about Node 26. An app ID appeared during the audit. A retry stopped at local credential storage. No identity or deployment verified.

### Judge trace and coverage

- SG02–06. `src/ui/settings.tsx` calls previewSource and saveConfig through `src/index.ts`. `src/access.ts` and `src/adapters/` check installation, administrator, same-site page, version and mapping. `tests/access.test.ts` exercises disconnected, denied, malformed, duplicate and foreign inputs.
- SG07–23 and SG36. `src/ui/panel.tsx` calls inspectIssue, previewDecision and commitDecision. `src/documents.ts` and `src/comparison.ts` parse, digest and compare. `tests/comparison.test.ts` covers structural edits, numbers, exclusions, source flags and unrelated reporting work. The UI rehearsal in `tests/decisions.test.ts` reopened revision 1, exposed hourly sync at unchanged estimate, retained a private pending request, showed revised E-02, rejected stale confirmation and reopened unchanged at accepted revision 2. Clarification survived reversion and exception required a reason.
- SG24–33. `src/decisions.ts` reauthorizes and checks signed inputs. `src/adapters/review-store.ts` conditions writes on mapping, control and record state. Resolver tests observed one winner for initial and later races, one decision after lost response, conflict on altered retry, no evidence on access loss, stale writes blocked after purge or remap and deletion on read at 30 days.
- SG01, SG34–35 and SG37 lack hosted acceptance evidence. [Phase 06](06-interface.md) recorded local keyboard progress but immediate mock responses left focus on the body. No live outcome was observed for any row. [evaluation.csv](../evaluation.csv) remains unchanged.

### Phase 10 live gates

Record actual Pass or Fail, build and sanitized evidence per P0 row. Hold release on failures or missing verification.

1. Only after explicit authorization, parent verifies app identity and supplies authorized synthetic sites. Run Forge lint on Node 22 or 24, verify scopes, entity provisioning, deployed frozen version and distribution URL. SG01 and SG37 require independent admin install from that link on a second site without developer credentials, timed first result against ten minutes and signed-out demo under five minutes matching that build. Coordinate video verification with parent when available.
2. SG02–06 verify Jira-only prompt, same-site connection and consent, real resolver principal and extension IDs, URL and three-clause preview, saved admin, non-admin denial, foreign URL, mismatched project and duplicate rejection.
3. SG07–19 and SG36 repeat the guide and unrelated reporting task against actual ADF and published storage. Check reload, unchanged estimate, deletion, negation, numbers, whitespace, status, paraphrase, comment exclusion, lists, links, embedded and oversized inputs, changed and surrounding source edits, missing IDs, exact old version retrieval and inaccessible history.
4. SG20–27 verify private pending actions through reload and reversion, no outbound writes, acceptance metadata and exception reasons. Race two tabs for first and later decisions. Verify conditional creation, stale Jira/page edits, preview expiry, post-write recheck, lost response replay and changed payload rejection.
5. SG28–33 test second account, edit and page revocation, cross-project denial, 429 including history, timeout and cleared UI. Verify offline-source purge, generation rotation, old previews, 30-day cleanup with controlled test dates, active counts and races with remap and deletion. Keep data synthetic pending parent review of orphan cleanup, moved issues, erasure and backups.
6. SG34 verify hosted keyboard navigation, focus after immediate and delayed results, narrow wrapping and text labels. SG35 measure 50 warm checks and separate cold runs across small and near-limit inputs, with errors and warm p95 against three seconds.

### Optional scope decision · 2026-12-14

Cut Rovo and the project queue. App verification, two-site access, transaction proof and hosted usability still need the remaining time before the 21 December target. Neither optional surface has independent permission evidence. Phase 08 should mark SG38–41 and SG42 individually Omitted with these reasons and this sheet as evidence, remove unsupported claims and verify the manual path. Add no agent, queue, permissions or external calls. Preserve every P0 gate.

## Handoff

Evidence: sowguard-forge/tests/decisions.test.ts reproduced SG18 and SG30. Both fixed in sowguard-forge/src/decisions.ts. Local 62/62, typecheck and build passed.

Next: Phase 08 document SG38–42 exclusions and remove claims. Parent verify identity and obtain site authorization. Phase 10 verify all SG01–37 gates above on the frozen build.

Attention: Forge lint blocked by credential storage. Use Node 22 or 24. Live permissions, storage races, cleanup, hosted focus, performance and independent installation remain unverified.

State: complete
