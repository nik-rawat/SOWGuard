# 01 · Plan and inspect the workspace

Role `sg_01_discovery` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 1, 2, 7, 10. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — None

## Parent preflight

Build locally with synthetic data. No external deployment, sharing or account changes authorized yet. The parent verified Node 26.13.0, npm 11.20.0 and an isolated Node 24.24.0 with Forge CLI 16.1.0 via npm exec. No site or authenticated CLI available yet. Defer account, eligibility and live checks to the parent and phase 10. Do not block local phases on remote prerequisites. Write the findings directly to this sheet now.

## Sub-phases

- [x] 01.1 Inventory existing code, CLI versions, site access and applicable instructions without modifying accounts.
- [x] 01.2 Confirm the single-project reviewer workflow, authorized environments and build boundary. Record unknowns with owners.
- [x] 01.3 Map each P0 test to a build or release phase. Set acceptance criteria and explicit cuts for Rovo and the review list.
- [x] 01.4 Write a concise architecture decision and risk register in phases/01-discovery.md. Identify work that can proceed offline.

## Exit test

Prove that the next agent has a concrete build path, dependencies and a test plan. Do not start scaffolding.

## Last-minute review

- [x] Eligibility, India deadline, development tenant access and judge-installation path.

## Discovery evidence · d050c7dbf0

Inspected root AGENTS.md and CONTRIBUTING.md on the parent’s codex/feat/scope-review branch. Git and publication remain with the parent. Project listing contains PLAN.md, JUDGE-GUIDE.md, evaluation.csv, phases/ and orchestration/ only. No app directory, manifest, lockfile or tests for the app exist. No nested AGENTS.md found. Local node -v returned v26.13.0 and npm -v returned 11.20.0. No forge executable on PATH. Parent preflight above supplies isolated Node 24.24.0 and Forge CLI 16.1.0 via npm exec. No authenticated CLI or site available per parent.

## Decision and offline build path

One project admin previews a published same-site page and designates themselves as the sole reviewer. The reviewer confirms the Jira summary, description, clause IDs and source version. Recheck compares live inputs with the last accepted revision. Pending clarification and private change requests preserve it. Only an explicit verified acceptance advances it. No automatic billing, client consent, outbound communication or product writes.

1. Phase 02 rechecks codegeist/SOWGuard/sowguard-forge/ before creation. Follow PLAN.md §4 for manifest.yml, Jira required, Confluence optional, project settings and issue panel. Target Node 22 runtime per plan, validate with the isolated CLI. Keep registration deferred and never ship a dummy ID.
2. Lock React compatible with @forge/react, @forge/bridge, @forge/resolver, @forge/api and @forge/kvs. Use strict TypeScript, React and Node types, runtime request validators and a local test runner such as Vitest. Separate src/contracts.ts and src/index.ts from ui/, pure domain/ and injected adapters/ for Jira, Confluence and conditional storage.
3. Use synthetic ADF, page versions, caller roles, fake clock and store in tests/fixtures/. Smoke test both shells, a typed resolver and missing connection with zero historical reads. Reproduce with npm ci, npm run typecheck, npm test and npm run build. Run forge lint through the isolated CLI and report registration limitations separately.
4. Phases 03–06 can exercise adapters with fakes, parser, diff, decision transitions and UI locally. Follow JUDGE-GUIDE.md with D-04 and E-02, reload revision 1, add hourly sync at 8h, prepare a pending request, edit E-02 and explicitly accept revision 2. Repeat on unrelated data.

## P0 ownership and acceptance

Ranges are inclusive. Use each evaluation.csv expected result as the assertion. Phase 07 audits core paths, 09 independently retests and 12 checks frozen evidence. No live tests ran during discovery. Leave actuals blank until observed, then record Pass or Fail with evidence.

| IDs | Phase | Required observation |
|---|---|---|
| SG01 | 10 | Independent admin installs from link and times first comparison, target within ten minutes. |
| SG02–SG05 | 03 | Missing connection hides history. Valid admin preview saves correct identity and version. Reject unauthorized or mismatched inputs without side effects. |
| SG06 | 04 | Duplicate or ambiguous IDs block approval. |
| SG07 | 05 | Reload preserves first revision, reviewer, time and source version. |
| SG08–SG15 | 04 | Show exact edits including negation, numbers, order and links. Ignore ordinary spacing and status, disclose excluded comments, block incomplete inputs. |
| SG16–SG19 | 03, 04 | Flag page version independently, require replacement for lost IDs and fresh review when history is unavailable. |
| SG20–SG23 | 05 | Pending survives reload and reversal. Acceptance preserves history. Exceptions require reasons. |
| SG24–SG27 | 05 | One concurrent winner, stale preview rejected, identical retry safe and changed payload rejected. |
| SG28–SG29 | 03, 05 | Lost access or wrong caller/project yields no private evidence or write. |
| SG30 | 06 | Timeout or throttling clears verified status and offers retry. |
| SG31–SG33 | 05 | Purge invalidates previews, expiry clears records and active mappings resist reassignment. |
| SG34 | 06 | Keyboard-only decisions and readable changes in narrow panel without color dependence. |
| SG35–SG36 | 09 | Report 50 warm checks including errors against 3 s p95 target and separate cold timings. Verify weekly-to-daily change on new page. |
| SG37 | 10–13 | Independent install matches signed-out playable public demo under five minutes. |

## Risks and release gates

- Phase 03 must derive caller and project server-side and verify user-context reads, scopes and historical availability on an authorized tenant. Denial suppresses private evidence. Never substitute current wording for missing history.
- Phase 05 must revalidate evidence at confirmation and prove conditional storage under concurrent writes, retries and purge on Forge before release. Local simulations alone cannot clear this risk.
- Phase 07 cuts the list first unless explicitly retained with time for SG42, ten visible items maximum, per-item authorization and incomplete coverage warning. Allow Rovo only after core passes with up to three hours and independent site proof. Cut if SG38–SG41 cannot prove authorized citations, safe questions, no mutations or leaks and manual fallback. Phase 08 records exclusions with reasons and evidence. Phase 09 independently checks retained features.
- Parent owns eligibility, registration, rights, category and official rules recheck. PLAN.md §7 targets 21 Dec 2026 18:00 IST. The listed 22 Dec noon PST converts to 23 Dec 01:30 IST. Parent checked the [official deadline](https://codegeist2026.devpost.com/rules) on 14 December 2026. Personal eligibility and registration remain unverified.
- Parent must authorize account changes, tenant access, deployment and sharing separately. Phase 10 needs development and unrelated judge test sites with Jira and Confluence, restricted tester and independent admin. Verify consent and the unlicensed production distribution link before replacing the guide placeholder. Phase 13 preserves access through the judging period. No working link or live installation verified.

## Handoff

Evidence: phases/01-discovery.md records local inventory, PLAN.md decisions, JUDGE-GUIDE.md walkthrough and phase coverage for all 37 P0 rows in evaluation.csv.

Next: Phase 02 recheck sowguard-forge/ and build local typed UI Kit shells and synthetic smoke tests. Record build, test, typecheck and lint outcomes separately.

Attention: Parent verify rules, eligibility and deadline, arrange authorized tenants and CLI access. Phase 10 verify installation on a second site. Live permissions and conditional writes remain unproven.

State: complete
