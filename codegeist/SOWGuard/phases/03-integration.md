# 03 · Investigate Jira and Confluence access

Role `sg_03_integration` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 3, 4, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [01](./01-discovery.md) · [02](./02-scaffold.md)

## Sub-phases

- [ ] 03.1 Verify the supported Forge runtime, API scopes, account identity, site connection, and version retrieval against current official documentation.
- [ ] 03.2 Build typed asUser adapters for Jira issue and permission checks and Confluence page and previous version reads. Validate same-site identifiers.
- [ ] 03.3 Enforce trusted project mapping, project administrator setup and designated reviewer checks on the server. Never fall back to elevated reads.
- [ ] 03.4 Implement configuration generation and safe remap constraints with typed missing, denied, throttled and unavailable outcomes.
- [ ] 03.5 Test mocked failures and exercise both allowed and denied paths on an authorized development site when available. Assign outstanding live checks to phase 10.

## Exit test

Demonstrate access filtering and consistent errors at the resolver boundary. Record live versus mocked evidence for SG02–SG05 and SG28–SG30.

## Last-minute review

- [ ] Connection, actual page-version availability, stale caches and hidden source metadata.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: pending

Next: pending

Attention: pending

State: pending
