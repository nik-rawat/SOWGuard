# 08 · Wire the optional reviewer assistant

Role `sg_08_assistant` · `gpt-6.2-sol` · medium\
Read [PLAN.md](../PLAN.md) sections 2, 6, 8. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [06](./06-interface.md) · [07](./07-core_audit.md)

## Sub-phases

- [ ] 08.1 Read the phase 07 decision. When an optional feature is cut, document the reason against each corresponding P1 row and remove any unsupported claim.
- [ ] 08.2 If included, implement a single read-only Rovo evidence action reusing authorized inspectIssue. Allow issue key only and restrict output to the caller.
- [ ] 08.3 Exercise authorized evidence, untrusted page instructions, cross-project denial and unavailable Rovo. Keep the manual review path working.
- [ ] 08.4 Only include the optional ten-issue queue if explicitly retained. Verify visibility per row and partial coverage. Record SG38–SG42 as tested or omitted.

## Exit test

Provide working optional features with evidence or a documented cut for each. No agent write, billing or messaging capability. No P0 omission.

## Last-minute review

- [ ] Do not select an unproven bonus. Remove nonworking optional entry points before freeze.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
