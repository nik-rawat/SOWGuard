# 08 · Wire the optional reviewer assistant

Role `sg_08_assistant` · `gpt-6.2-sol` · medium\
Read [PLAN.md](../PLAN.md) sections 2, 6, 8. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [06](./06-interface.md) · [07](./07-core_audit.md)

## Sub-phases

- [x] 08.1 Follow the phase 07 decision, document each P1 exclusion and remove unsupported release claims.
- [x] 08.2 Verify the release excludes the Rovo module and action as decided in phase 07.
- [x] 08.3 Exercise manual comparison and decisions with no Rovo module, including authorized evidence, instruction-like source text and cross-project denial. Agent-specific tests are covered by the documented cut.
- [x] 08.4 Verify the release excludes the queue and record SG38–SG42 as omitted with reasons.

## Exit test

Provide working optional features with evidence or a documented cut for each. No agent write, billing or messaging capability. No P0 omission.

## Last-minute review

- [x] Verify the manifest, resolver and UI have no optional entry points and release materials present the manual workflow.

## Verification · attempt ccc20b0369

- The [phase 07 decision](07-core_audit.md#optional-scope-decision--2026-12-14) excluded Rovo and the ten-issue queue to reserve time for P0 verification. Independent site evidence is missing for both. [evaluation.csv](../evaluation.csv) records the reason and evidence for each of SG38–SG42. Agent citation, instruction handling, caller isolation and failure behavior, plus queue visibility and partial coverage, were excluded from live testing with those features.
- Reviewed [manifest.yml](../sowguard-forge/manifest.yml), [src/index.ts](../sowguard-forge/src/index.ts) and the UI sources. The app exposes the Jira settings and manual issue panel. No agent action, queue entry point, billing or messaging capability was added. The [judge guide](../JUDGE-GUIDE.md) and [storyboard](../PLAN.md#9-demo-and-devpost-package) use the manual private draft. The plan labels the agent design as deferred.
- From `sowguard-forge/`, `npm test` passed 63/63 across four files. The [manual panel regression](../sowguard-forge/tests/decisions.test.ts) displayed the exact instruction-like clause to the authorized reviewer, required review, denied the cross-project read without returning evidence, preserved the stored approval and observed only Jira and Confluence reads. The existing panel rehearsal recorded a private pending request, rejected stale confirmation and accepted revision 2 after a fresh review, with no agent module.
- `npm run typecheck`, `npm run build` and `git diff --check` passed. This phase used synthetic fixtures and static inspection. No hosted run was performed. All 37 P0 matrix rows were preserved byte-for-byte. Phase 10 owns Forge lint and the live release gates in the phase 07 handoff.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: evaluation.csv records SG38–SG42 omissions. sowguard-forge/tests/decisions.test.ts verifies manual review and cross-project denial. Local tests passed 63/63. Typecheck and build passed.

Next: Phase 09 independently verify the manual workflow. Parent and phase 10 verify Forge lint and all SG01–SG37 live gates. Record observed Pass or Fail in evaluation.csv.

Attention: Phase 08 used synthetic fixtures only. Rovo and queue are excluded. Hosted permissions, storage, usability, performance and installation still require phase 10 evidence.

State: complete
