# 05 · Implement guarded approvals and retention

Role `sg_05_decisions` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 3, 4, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [03](./03-integration.md) · [04](./04-comparison.md)

## Sub-phases

- [x] 05.1 Define typed initial approval, pending clarification, private change request, exception, accepted revision and purge transitions.
- [x] 05.2 Bind previews to the current authorized actor, project, issue, source, intent and expiring nonce. Recheck both sources at confirmation.
- [x] 05.3 Implement conditional create and revision updates, generation rotation, bounded metadata and retry deduplication. Preserve pending status on reversion.
- [x] 05.4 Implement retention, authorized purge and read-time expiry. Keep commercial wording out of logs and issue properties.
- [x] 05.5 Test two simultaneous first approvals, competing revisions, timeout replay, changed payloads and attempts after purge or expiry. Cover SG07 and SG20–SG33.

## Exit test

Show that a stale preview cannot commit, no retry doubles a decision, and loss of access suppresses snapshots. Distinguish emulated and live storage tests.

## Last-minute review

- [x] User data erasure, concurrent first writes, stale submissions, lost responses and remapping.

## Verification and review

From `sowguard-forge/` on Node 24.24.0, `npm run typecheck`, `npm run build`, `npm test` (53/53 across four files, 18 decision tests) and `git diff --check` passed. The installed @forge/manifest validator passed on a temporary copy with a synthetic ID. Forge lint with analytics disabled stopped at missing app registration. No deployment or live product or storage runs. Leave evaluation.csv live cells blank until phase 10.

- 05.1–05.2 · `src/decisions.ts`, `src/access.ts`, `src/contracts.ts`, `src/index.ts`. Strict resolver inputs, authenticated current reads and signed five-minute previews. The server-issued request UUID is the decision nonce. The random control generation stays server-side. Each confirmation re-reads Jira and Confluence. Post-write inspection rechecks access and shows edits after capture. There is no atomic transaction across product reads and Forge writes.
- 05.3–05.4 · `src/adapters/review-store.ts` and `manifest.yml`. Installation-scoped config, control and review conditions use distinct keys. The active count changes with creation and deletion. Only the latest approved Jira lines, selected digests and up to ten metadata entries persist in a review, with a 128 KiB encoded limit. No draft, page quotes, product writes or private logging. Identical authorized retries return the original decision and current inspection while retained. Evicted requests conflict on revision. Deletion rotates the control and drops private records.
- 05.5 · `tests/decisions.test.ts` invokes the resolver with synthetic product responses. The installed Forge KVS builder serializes real filters. In-memory I/O evaluates equality and absence atomically. This tests application conditions only. `tests/access.test.ts` also covers denial, throttling and incomplete responses.
- SG07, SG20–23 · Reload retained revision 1 and both selections. Pending change request and clarification preserved the baseline. Reversion kept the pending flag and showed outdated inputs. Acceptance retained prior metadata and cleared differences. Missing exception reason or confirmation failed. Replacement of missing selections required explicit acceptance.
- SG24–27 · Concurrent first writes and competing revisions each produced one success and one conflict. Jira and page edits, selection tampering and expiry rejected the preview without creating a record. A simulated timeout after applying the write returned unavailable. Retrying after preview expiry and a Jira edit returned the original outcome with one metadata entry. Changed payload conflicted. After eleven writes only ten entries remained and the first request could not be applied again.
- SG28–30 · Wrong project or reviewer, denied page reads including after the write, and throttling suppressed protected responses. Authorization precedes replay. No prior success data returned on errors.
- SG31–33 · Authorized admin purge worked disconnected from Confluence. Non-admin, actor substitution, unconfirmed and expired purge failed. Unused first previews and stale revisions failed after deletion. The 30-day clock restarted on decision and read-time cleanup removed the review and released the count. Active remap failed. Paused first writes lost to purge and remap, and a paused update lost to purge.

### Integration and limits

Phase 06 should use inspectIssue.revision for optimistic concurrency and approvedRevision for display. Pass issueId, revision, ids and action to previewDecision. Clarify requires unclear or scope-gap. Exception requires internal-exception or approved-tradeoff. Other actions omit reason. Send the identical intent plus returned requestId, expires, token and confirmed true to commitDecision. Retry the same envelope on lost response. Use previewPurge and purgeReview separately with issueId, revision, nonce, expires, token and confirmed true. Clear prior displays on failure and keep drafts local.

Cleanup is lazy on authorized access. Unvisited expired records may block remap until inspected or purged. Control keys retain a random generation and issue/project key. Purge requires a readable Jira issue in the original project and reviewer edit or project admin rights. Parent must resolve orphaned or moved issues, account erasure, backups and unattended cleanup before real customer data. Phase 10 must verify deployed conditional transactions, permissions, expiry and remapping on synthetic records.

## Handoff

Evidence: sowguard-forge/tests/decisions.test.ts and tests/access.test.ts under sowguard-forge. 53/53 local tests, typecheck, build and temporary manifest validation passed. SG07 and SG20–SG33 emulated.

Next: Phase 06 wire typed previews, retry envelopes, private drafts and purge. Phase 10 register, lint and repeat races, access loss and retention on live Forge. Record live results in evaluation.csv.

Attention: No live storage proof. Expiry cleanup is lazy. Parent must address orphaned issues, account erasure and backups before real data. Forge lint blocked by missing registration.

State: complete
