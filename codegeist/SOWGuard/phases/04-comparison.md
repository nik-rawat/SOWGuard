# 04 · Build the comparison engine

Role `sg_04_comparison` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 3, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [02](./02-scaffold.md) · [03](./03-integration.md)

## Sub-phases

- [ ] 04.1 Implement structured Jira ADF and Confluence clause parsing. Reject duplicate IDs, unsupported content, oversized input and silent truncation.
- [ ] 04.2 Normalize tracked content conservatively. Preserve numbers, negation, links, case and list structure. Version the canonical format and digest inputs.
- [ ] 04.3 Produce additions, removals and independent source-version and selected-clause flags. Distinguish missing old content from inaccessible current content.
- [ ] 04.4 Test equivalent phrasing, changed frequency, clauses moved or removed, and a second domain unrelated to CRM. Exercise SG06 and SG08–SG19 plus SG36.

## Exit test

Show exact changes for real input fixtures and no unsupported or incomplete document being reported unchanged. Record failing cases as blockers.

## Last-minute review

- [ ] No automatic contract interpretation. A page edit outside the selected clause still needs review.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
