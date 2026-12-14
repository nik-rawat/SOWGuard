# 05 · Implement guarded approvals and retention

Role `sg_05_decisions` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 3, 4, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [03](./03-integration.md) · [04](./04-comparison.md)

## Sub-phases

- [ ] 05.1 Define typed initial approval, pending clarification, private change request, exception, accepted revision and purge transitions.
- [ ] 05.2 Bind previews to the current authorized actor, project, issue, source, intent and expiring nonce. Recheck both sources at confirmation.
- [ ] 05.3 Implement conditional create and revision updates, generation rotation, bounded metadata and retry deduplication. Preserve pending status on reversion.
- [ ] 05.4 Implement retention, authorized purge and read-time expiry. Keep commercial wording out of logs and issue properties.
- [ ] 05.5 Test two simultaneous first approvals, competing revisions, timeout replay, changed payloads and attempts after purge or expiry. Cover SG07 and SG20–SG33.

## Exit test

Show that a stale preview cannot commit, no retry doubles a decision, and loss of access suppresses snapshots. Distinguish emulated and live storage tests.

## Last-minute review

- [ ] User data erasure, concurrent first writes, stale submissions, lost responses and remapping.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
