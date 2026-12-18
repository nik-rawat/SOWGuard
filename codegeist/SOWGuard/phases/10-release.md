# 10 · Verify installation and release candidate

Role `sg_10_release` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 7, 8, 10. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [09](./09-verification.md)

## Release reconciliation candidate

The development results below refer to 2.4.0 and predate the Rovo build. Verify the new fingerprint before rollout. When the agent is included in the candidate, check the [reconciliation acceptance tests](../RECONCILIATION-TESTS.md) in addition to the manual flow. Confirm caller identity, Rovo availability and required Jira scope consent on a fresh site. Update the judge guide from actual observations before sharing.

## Development deployment of the Rovo evidence build

On 16 December 2026 at 23:32 IST, Forge reported development 2.5.0 active from commit `5c2eb44`. A clean snapshot passed typecheck, 81 tests and deploy-time lint. The existing major 2 installation remained up to date with Jira and Confluence connected. No scope consent changed. The browser and native Chrome controls were unavailable, so this confirms deployment only. Rovo launch, live action context and an independent installation remain unverified.

## Development installation of the confirmed-repair build

Forge deployed commit `81e3fc8` as development 3.0.0. The authorized upgrade of the existing Jira development installation accepted `write:jira-work`. Forge lists version 3 up to date, Confluence connected, and active draft and execution indexes. The browser host and native Chrome controls remained unavailable. No synthetic Jira changes or live Rovo outcomes were observed in this attempt. Production and independent installation remain open.

## Parent authorization and preflight

14 December 2026 · Development only. The parent handled deployment and hosted testing. This supersedes the previous local-only preflight. No production, sharing, independent installation or submission authorization. The worker must stay offline, preserve all code and existing work, validate the phase 09 digest and local checks, and incorporate only the parent observations below. Update the five applicable matrix rows with clearly scoped development Actual and evidence references. Keep release verdicts blank pending independent retest. Record what still prevents release and leave the phase blocked. Keep the earlier verification as dated history.

## Development observations

14 December 2026 · Parent verified SHA-256 `f588c2dbc1ad755723ccb88a1dd4e07a0c83e466a03d6ae698481c66540db7cb` before and after deployment. On Node 24, typecheck, build, 72 tests and authenticated Forge lint passed. Forge CLI 16.1.0 deployed 2.4.0 to development, listed Success at 12:19:02 UTC and confirmed an up-to-date major 2 installation with Jira and Confluence on one site. No new consent or changes to scopes or mapping. A fresh Jira tab at 17:50:01 IST showed existing revision 2, source v2, zero changes, an earlier change request and the original v1 approval. The original task and source were left intact. The previous v1 to v2 publication was not repeated on this build.

The parent exercised a new synthetic task in the connected project through the native Jira UI. One reviewer, two Chrome tabs, source held at v2. Times below are IST. These are development results only. They cannot clear the independent release gate.

- SG07 · Approved D-04 and E-02 at 17:51:24. A separate tab at 17:51:34 showed revision 1, source v2, the same reviewer and timestamp and zero changes.
- SG25 · Previewed an hourly revision in the second tab. Saved a 15-minute interval in the first tab, then confirmed the older preview. Jira showed “Reload and preview the latest inputs again.” Recheck returned only the initial approval.
- SG10 · At 17:52:17 the panel required review, with one removed hourly description and one added description specifying every 15 minutes. The summary was unchanged.
- SG21 · Recorded an unclear-requirement clarification at 17:52:51, restored the hourly description and reloaded. At 17:53:14 zero lines differed, review was still required, the pending clarification was outdated and revision 1 remained in effect.
- SG22 · Explicit acceptance at 17:53:32 recorded revision 2. Recheck at 17:53:38 showed unchanged inputs, zero additions or removals, the earlier pending decision and revision 1 in history. No unresolved prompt remained.

## Sub-phases

- [ ] 10.1 Check build, test, lint, compatibility, app identity, permission consent and tested revision. Review unresolved live gates.
- [x] 10.2 Use only authorized environments. If a required deployment or sharing action lacks authorization or interactive access, prepare the instructions and mark blocked.
- [ ] 10.3 Run the installed build on a second site with an admin and restricted account. Test real storage races, cleanup, current and prior page reads, and optional features.
- [ ] 10.4 Update all P0 rows except the public video gate SG37 with actual results and evidence. Retest or cut any unproven P1 feature.
- [ ] 10.5 Freeze the verified version and provide sanitized installation and rollback notes. Preserve the unlicensed judge link.

## Exit test

Require verified installation and evidence for SG01–SG36. No claims based only on fixtures. Keep the real sharing URL in the authorized submission material.

## Last-minute review

- [x] Production consent, unrelated-site installation, live storage behavior and link survival during judging.

## Local verification · 2026-12-14 · 5399ae1466

From `sowguard-forge/`, the [phase 09 fingerprint](09-verification.md#offline-results) reproduced SHA-256 `f8bf2b4ef33f535f2f6c6bb143c757fa63cbae58d8632924172b78666aa449eb` for 0.1.0. The parent committed the tested source separately from the release handoff. No production version frozen. Node 24.24.0 ran `npm run typecheck`, `npm run build` and `npm test` successfully, 67/67 across three files. Offline `@forge/manifest.validate(false)` returned success and zero errors. Authenticated lint evidence comes from the parent preflight above.

[Manifest](../sowguard-forge/manifest.yml) matches HEAD and has a registered ID, Node 22 runtime, required Jira, optional Confluence and scopes `read:jira-work`, `read:page:confluence`, `storage:app`. Console identity, consent, runtime and entity provisioning remain unverified. A subsequent parent check confirmed one up-to-date development installation on Jira (version 2). Confluence was absent from the connected products. This confirms installation presence only. It does not establish which source revision is deployed or how it behaves. No sandbox authorization, deployment, installation, sharing or terms acceptance this attempt. 10.2 covers the instructions and authorization check only.

[Matrix](../evaluation.csv) parsed in order. SG01–36 have zero live outcomes. SG37 remains pending separately. SG38–42 retain documented Rovo and queue exclusions, consistent with the manifest. No CSV changes. The [guide](../JUDGE-GUIDE.md) still has a placeholder.

## Original rollout instructions from attempt 5399ae1466

1. Obtain explicit site and action authorization, sandbox host, admin and restricted accounts. Recheck `forge install list` from the app directory, match the console app ID to the manifest and verify the digest and `forge lint` before deployment. Recheck changed inputs.
2. With development approval run `forge deploy -e development`. For a fresh site run `forge install -e development --site <sandbox-host> --product jira`. Review consent with the admin. Check Jira alone first, then connect same-site Confluence and verify current and previous page reads and storage provision. Confirm the install and version. Exercise denial, concurrent approval, retry, remap, expiry and purge before production.
3. Only with separate production and sharing approval run `forge deploy -e production`. Record version and digest, verify schema and scopes, then enable unlicensed sharing in the developer console under Distribution. Keep the URL only in authorized submission material. Have an independent admin install via that link on an unrelated authorized site, review consent and time the guide through first comparison.
4. Repeat SG01–36 on the installed candidate with synthetic data and both roles. Follow [phase 09](09-verification.md) for race, cleanup, keyboard and latency checks. Record actual observations, Pass or Fail and sanitized project-relative evidence per row. Hold release until all pass. Freeze the verified build and preserve sharing without regenerating the link or entering Marketplace review through 3 February 2027.
5. On failure stop rollout and record affected version and scope. No known good deployment established here. Before any authorized rollback verify the previous build's schema compatibility, redeploy that revision only if safe and retest access and stored decisions. Otherwise keep release blocked. Preserve data and judge access.

## Development verification · 2026-12-14 · bc05a70aa8

The [phase 09 fingerprint](09-verification.md#offline-results) matched the full deployment digest above before and after offline checks in `sowguard-forge/`. Node 24.24.0 passed typecheck, build, 7 selected smoke tests and all 72 tests across three files. Offline manifest validation returned zero errors. The [manifest](../sowguard-forge/manifest.yml) retains the registered ID, Node 22 runtime, required Jira, optional Confluence and the three scopes listed in the earlier verification. Authenticated lint and installation evidence come from the parent. This worker stayed offline.

[Matrix](../evaluation.csv) validation confirmed 42 ordered rows. Only SG07, SG10, SG21, SG22 and SG25 changed. Actual records development Pass results from the [parent observations](#development-observations) alongside references to the original offline evidence. SG01–36 have no independent verdicts. SG37 remains pending and SG38–42 retain their documented exclusions.

10.1 remains open for production identity and consent. The single reviewer and fixed source version leave restricted access, historical reads after a new publication, simultaneous approvals, retry after lost response, purge and expiry unverified. Hosted focus and latency also need testing. The [guide](../JUDGE-GUIDE.md) still has a placeholder. No independent installation, production deployment or sharing was authorized. No release frozen. Follow the rollout and rollback steps above after authorization.

### Parent review of attempt bc05a70aa8

The phase worker saved its findings and then exited with a CLI usage limit. The runner recorded HOLD. The parent verified the saved evidence and matrix structure independently. Keep phase 10 open and retry with a fresh worker once the necessary access and capacity are available.

## Handoff

Evidence: phases/10-release.md#development-observations and evaluation.csv record five development passes. Phase 09 digest matched twice. Typecheck, build, smoke, 72 tests and offline manifest validation passed.

Next: Parent obtain production, sharing and second-site approval. Verify identity and consent, install via the judge link with an independent admin, then test SG01–36 with admin and restricted accounts.

Attention: One development site and one reviewer only. No independent verdicts, verified production consent, frozen build or tested judge link. Storage races, retry, purge and access checks remain open.

State: blocked
