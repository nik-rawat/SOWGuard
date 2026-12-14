# 09 · Run independent quality and performance investigation

Role `sg_09_verification` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 5, 8. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [07](./07-core_audit.md) · [08](./08-assistant.md)

## Sub-phases

- [ ] 09.1 Reproduce the full walkthrough with an unrelated synthetic example. Check baseline, pending and source-change precedence.
- [ ] 09.2 Investigate regression, performance and permission failures. Record commands, tested revision and sanitized evidence in evaluation.csv.
- [ ] 09.3 Measure warm and cold latency where possible. Separate measurements from goals. Identify every remaining test that needs an actual site.
- [ ] 09.4 Assess buyer evidence against manual history lookup and report sample limits. No invented interview results.
- [ ] 09.5 Resolve core defects and rerun affected tests before passing a release candidate to phase 10.

## Exit test

All offline P0 checks pass with evidence. Give phase 10 an explicit list of outstanding live tests and the exact candidate to deploy.

## Last-minute review

- [ ] Performance sample size, false review prompts, snapshot exposure, unsupported data and no hidden test failures.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
