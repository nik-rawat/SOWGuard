# 10 · Verify installation and release candidate

Role `sg_10_release` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 7, 8, 10. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [09](./09-verification.md)

## Parent authorization and preflight

Local build and synthetic checks only. The parent has requested a sandbox URL and authorization. Unless a later explicit update says otherwise, do not register, deploy, install, enable sharing or accept any terms. Registration changed during phase 08. A registered app ID is now in the manifest. The parent verified Forge authentication and a clean forge lint using Forge CLI 16.1.0 under Node 24.24.0. The installation list was empty at 11:03 UTC. If the worker sandbox cannot access credentials, rely on this parent lint report and do not change authentication or IDs. The parent will check for development installations again after this phase. Prepare only the exact remaining setup steps, mark missing live evidence blocked, and do not replace blanks with simulated passes.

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

## Parent handoff for all outstanding release risks

1. Obtain explicit site and action authorization, sandbox host, admin and restricted accounts. Recheck `forge install list` from the app directory, match the console app ID to the manifest and verify the digest and `forge lint` before deployment. Recheck changed inputs.
2. With development approval run `forge deploy -e development`. For a fresh site run `forge install -e development --site <sandbox-host> --product jira`. Review consent with the admin. Check Jira alone first, then connect same-site Confluence and verify current and previous page reads and storage provision. Confirm the install and version. Exercise denial, concurrent approval, retry, remap, expiry and purge before production.
3. Only with separate production and sharing approval run `forge deploy -e production`. Record version and digest, verify schema and scopes, then enable unlicensed sharing in the developer console under Distribution. Keep the URL only in authorized submission material. Have an independent admin install via that link on an unrelated authorized site, review consent and time the guide through first comparison.
4. Repeat SG01–36 on the installed candidate with synthetic data and both roles. Follow [phase 09](09-verification.md) for race, cleanup, keyboard and latency checks. Record actual observations, Pass or Fail and sanitized project-relative evidence per row. Hold release until all pass. Freeze the verified build and preserve sharing without regenerating the link or entering Marketplace review through 3 February 2027.
5. On failure stop rollout and record affected version and scope. No known good deployment established here. Before any authorized rollback verify the previous build's schema compatibility, redeploy that revision only if safe and retest access and stored decisions. Otherwise keep release blocked. Preserve data and judge access.

## Handoff

Evidence: phases/10-release.md and sowguard-forge/manifest.yml — digest matched phase 09, typecheck, build, 67 tests and offline schema passed. Parent reported clean lint.

Next: Parent obtain sandbox and deployment approval, confirm identity and installs, then follow setup above. Verify SG01–36 on the authorized independent installation and record results in evaluation.csv.

Attention: Development Jira installation detected. No Confluence connection, live storage evidence, frozen release or tested judge link. Parent owns production and sharing authorization, rollback and link continuity.

State: blocked
