# 03 · Investigate Jira and Confluence access

Role `sg_03_integration` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 3, 4, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [01](./01-discovery.md) · [02](./02-scaffold.md)

## Sub-phases

- [x] 03.1 Verify the supported Forge runtime, API scopes, account identity, site connection, and version retrieval against current official documentation.
- [x] 03.2 Build typed asUser adapters for Jira issue and permission checks and Confluence page and previous version reads. Validate same-site identifiers.
- [x] 03.3 Enforce trusted project mapping, project administrator setup and designated reviewer checks on the server. Never fall back to elevated reads.
- [x] 03.4 Implement configuration generation and safe remap constraints with typed missing, denied, throttled and unavailable outcomes.
- [x] 03.5 Test mocked failures and exercise both allowed and denied paths on an authorized development site when available. Assign outstanding live checks to phase 10.

## Exit test

Demonstrate access filtering and consistent errors at the resolver boundary. Record live versus mocked evidence for SG02–SG05 and SG28–SG30.

## Last-minute review

- [x] Connection, actual page-version availability, stale caches and hidden source metadata.

## Results · attempt 823a1844a1

### Documentation and implementation

- The [Forge manifest](https://developer.atlassian.com/platform/forge/manifest-reference/) supports nodejs22.x. [Compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/) limits Jira and optional Confluence to one site. [Resolver context](https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/) supplies the principal and installation contexts. [Access checks](../sowguard-forge/src/access.ts) require matching Jira and Confluence site ARIs and refuse missing identity. Verify real ARI shapes in phase 10.
- [Issue](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/) and [permission](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/) reads use read:jira-work. [Server info](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-server-info/) accepts any OAuth scope. Its baseUrl determines the allowed HTTPS origin for canonical wiki page URLs. Short links require numeric ID entry. [Product adapters](../sowguard-forge/src/adapters/products.ts) use asUser and fixed routes exclusively.
- [Page by ID](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/) documents read:page:confluence, body-format and version. Updated [manifest](../sowguard-forge/manifest.yml) accordingly. Tests verify exact version requests and rejection of substituted versions. Phase 10 must compare different known bodies on a published page. Phase 04 must suppress unavailable prior quotes and keep current access mandatory.
- [Forge storage](https://developer.atlassian.com/platform/forge/storage-reference/kvs/) requires storage:app. [Config](../sowguard-forge/src/adapters/config.ts) uses [entity transaction conditions](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/) on creation and replacement. Mock tests verify filter construction, revision checks, refusal with active records and generation rotation. Phase 05 must update activeReviews atomically on first approval and removal, guard generation on every decision and prove concurrent writes. No live transaction semantics established.

### Resolver evidence

From sowguard-forge/ under Node 24.24.0, npm run typecheck, npm run build and npm test passed (19/19 including six scaffold tests). A disposable clean offline npm ci with phase 02's cache passed typecheck and the then-current 18 tests before adding the disconnected case. Full @forge/manifest validation passed with a temporary synthetic ID outside the project. Forge lint stopped at missing registration.

[Access tests](../sowguard-forge/tests/access.test.ts) invoke the Forge handler with synthetic runtime principals and mocked product and storage calls. All rows below are mocked only. No registered app or authorized test installation was supplied. Phase 10 owns live allowed and denied runs for all seven rows. [Evaluation](../evaluation.csv) remains blank for these rows until observed live.

| Row | Observed at the boundary |
|---|---|
| SG02 | Missing or foreign Confluence connection prompted setup before issue or config reads. |
| SG03 | Same-site preview returned three fixture IDs and v1. Save re-read the page and stored the runtime admin. Phase 04 must replace preview hints with validated clause parsing. |
| SG04 | Direct non-admin save denied before page read or write. |
| SG05 | Foreign origin and injected project rejected. Only fixed Jira routes called. |
| SG28 | After success, 401, 403 and 404 returned identical denial with no source metadata. Phase 05 must repeat with stored approval and commit. |
| SG29 | Wrong reviewer, forged fields, issue mismatch, project mismatch and lost edit rights blocked before page read or write. |
| SG30 | After success, throttle preserved nine-second retry delay. Timeout, partial data and 503 returned only retry errors. No resolver success cache. Phase 06 must clear rendered evidence on recheck and discard late responses. |

## Handoff

Evidence: sowguard-forge/tests/access.test.ts and results above. 19/19 local tests, build, typecheck and temporary manifest validation passed. SG02–SG05 and SG28–SG30 mocked only.

Next: Phase 04 reuse authorizedInputs and validate clauses. Phase 05 maintain activeReviews transactionally. Phase 06 clear stale UI. Phase 10 register, lint, verify site contexts, consent, access, history and writes.

Attention: No live site or registered ID. Phase 10 record live results in evaluation.csv. Phase 05 prove conditional creation and purge races before relying on remap protection.

State: complete
