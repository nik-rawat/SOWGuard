# 10 · Verify installation and release candidate

Role `sg_10_release` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 7, 8, 10. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [09](./09-verification.md)

## Sub-phases

- [ ] 10.1 Check build, test, lint, compatibility, app identity, permission consent and tested revision. Review unresolved live gates.
- [ ] 10.2 Use only authorized environments. If a required deployment or sharing action lacks authorization or interactive access, prepare the instructions and mark blocked.
- [ ] 10.3 Run the installed build on a second site with an admin and restricted account. Test real storage races, cleanup, current and prior page reads, and optional features.
- [ ] 10.4 Update all P0 rows except the public video gate SG37 with actual results and evidence. Retest or cut any unproven P1 feature.
- [ ] 10.5 Freeze the verified version and provide sanitized installation and rollback notes. Preserve the unlicensed judge link.

## Exit test

Require verified installation and evidence for SG01–SG36. No claims based only on fixtures. Keep the real sharing URL in the authorized submission material.

## Last-minute review

- [ ] Production consent, unrelated-site installation, live storage behavior and link survival during judging.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
