# 07 · Investigate core failures before optional work

Role `sg_07_core_audit` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 2, 5, 8. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [03](./03-integration.md) · [04](./04-comparison.md) · [05](./05-decisions.md) · [06](./06-interface.md)

## Sub-phases

- [ ] 07.1 Trace the production code paths behind the main judge scenario. Compare expected and observed coverage with evaluation.csv.
- [ ] 07.2 Reproduce permission, unsupported content and concurrency risks using synthetic accounts or isolated tests.
- [ ] 07.3 Fix release-blocking defects in the owning code with focused regression tests. Re-run core checks and identify untested live assumptions.
- [ ] 07.4 Decide whether Rovo fits the remaining time and whether the project list is cut. Hand phase 08 a precise scope and constraints.

## Exit test

Record reproducible core test results, list every outstanding live gate for phase 10 and make a dated Rovo and queue decision. Never defer an observed core failure as a feature cut.

## Last-minute review

- [ ] A green mock test is insufficient evidence of real Forge permission or transaction behavior.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
