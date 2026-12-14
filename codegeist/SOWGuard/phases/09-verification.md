# 09 · Run independent quality and performance investigation

Role `sg_09_verification` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 5, 8. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [07](./07-core_audit.md) · [08](./08-assistant.md)

## Parent review notes

Inspect for leftover scaffolding now that the real panels exist. If getScaffoldStatus and scaffold-status.tsx are still present but unused, remove those surfaces and replace their smoke checks with meaningful malformed-input and read-only contract checks on the real resolver. Preserve the npm smoke command. Verify the latest native UI bundles and offline manifest schema. No authenticated site is currently available. Keep real acceptance evidence separate from local results.

## Sub-phases

- [x] 09.1 Reproduce the full walkthrough with an unrelated synthetic example. Check baseline, pending and source-change precedence.
- [x] 09.2 Investigate regression, performance and permission failures. Record commands, tested revision and sanitized evidence in evaluation.csv.
- [x] 09.3 Measure warm and cold latency where possible. Separate measurements from goals. Identify every remaining test that needs an actual site.
- [x] 09.4 Assess buyer evidence against manual history lookup and report sample limits. No invented interview results.
- [x] 09.5 Resolve core defects and rerun affected tests before passing a release candidate to phase 10.

## Exit test

All offline P0 checks pass with evidence. Give phase 10 an explicit list of outstanding live tests and the exact candidate to deploy.

## Last-minute review

- [x] Performance sample size, false review prompts, snapshot exposure, unsupported data and no hidden test failures.

## Offline results

2026-12-14 · Candidate `sowguard-forge/` 0.1.0, SHA-256
`f8bf2b4ef33f535f2f6c6bb143c757fa63cbae58d8632924172b78666aa449eb`.
This identifies the tested working files including the manifest, lock and tests before a parent commit. Recompute from the app directory before deployment. Reverify any changed input.

```sh
(find src tests -type f; printf '%s\n' manifest.yml package.json package-lock.json tsconfig*.json) | LC_ALL=C sort | xargs shasum -a 256 | shasum -a 256
npm run typecheck
npm run build
npm run test:smoke
npm test
node_modules/.bin/vitest run tests/decisions.test.ts -t SG35 --reporter=verbose --silent=false
export SOWGUARD_FORGE_LIBS="$(npm root -g)/@forge/cli/node_modules"
NODE_PATH="$SOWGUARD_FORGE_LIBS" node -e 'require("@forge/manifest").validate(false).then(({success,errors})=>{console.log({success,errors});process.exitCode=Number(!success)})'
```

Node 24.24.0, Forge CLI libraries 16.1.0. Typecheck and build passed. Removed unused scaffold handler, contracts, component and stale generated JS. Moved fixture regression to tests/access.test.ts. Smoke passed 7/7 including malformed inspection before I/O and read-only source preview. Compiled handler rejected empty inspection. Full run passed 67/67 in three files with no skips. The initial bundle attempt caught the obsolete component mid-removal. After deletion both settings and panel emitted HTML and JS via the [phase 02 NativeUIBundler command](02-scaffold.md). The checked-in manifest already contains an ID. After discarding an invalid temporary duplicate-ID setup, full validation directly on the unchanged manifest returned success with zero errors. Identity, authenticated lint and deployability remain unverified.

- SG02–06 and SG28–30. Mocked connection, caller, project, source and permission failures blocked protected reads or writes. Denial after approval returned failure only, including replay. Throttling cleared evidence and exposed retry timing. A stored Jira snapshot still exists until purge or lazy expiry. Use synthetic records only. Parent owns orphan cleanup, erasure and backup policy.
- SG07–19. Exact additions with unchanged estimate, deletion, negation, numbers, structural edits and destinations survived comparison. Repeated ordinary spaces, status and comment controls stayed unchanged. Paraphrase and unrelated page edits prompted review by design and can add unnecessary work. Duplicate IDs, unsupported embeds and excess input blocked approval. Missing history suppressed old quotes.
- SG20–27 and SG31–33. Private pending, revert, explicit acceptance, exception reasons, simultaneous approvals, stale previews, lost response, conflicting replay, purge races, expiry and remap checks passed against in-memory transaction emulation. Real storage isolation remains open.
- SG36. New Warehouse operations page and W-7 selection went from awaiting review to accepted revision 1. Weekly to daily produced exact removed and added lines. A pending request retained revision 1. A matching amendment still required review with pending, Jira, clause and version flags together, old and new quotes and outdated pending status. Explicit acceptance alone yielded clean revision 2.

### Timing and buyer evidence

SG35 local unchanged inspections with simulated product and storage calls. One first post-approval call per size took 1.44 and 1.71 ms. Following 50 sequential calls per size gave nearest-rank warm p95 of 1.24 ms small and 2.45 ms large, zero errors across 102 calls. Large uses 11,950 description characters and 30 clauses including 27 of 990 characters. No network, rendering or changed-line stress in this sample.

Fresh Node processes timed loading the compiled comparison module plus snapshot and comparison after fixture setup. Small 77.35, 59.61, 60.49 ms. Large 61.63, 61.55, 61.36 ms. All six unchanged, zero errors. This measures local module startup only. Forge cold time and the hosted warm target remain open.

```sh
for size in small large; do
  for trial in 1 2 3; do
    node -e '
      const {originalIssue:i,originalPage:p}=require("./tests/fixtures/scope.ts");
      if(process.argv[1]==="large"){
        i.fields.description.content[0].content[0].text="x".repeat(11950);
        for(let j=0;j<27;j++) p.body.storage.value+="<p>R-"+j+" | "+"y".repeat(990)+"</p>";
      }
      const start=performance.now();
      const {snapshot,compare}=require("./dist/comparison");
      const result=compare(i,p,snapshot(i,p,["D-04","E-02"]));
      console.log(process.argv[1],performance.now()-start,result.status);
      if(result.status!=="Reviewed inputs unchanged")process.exit(1);
    ' "$size" || exit 1
  done
done
```

One synthetic reporting walkthrough. Manual reconstruction requires locating the approved issue wording and matching page version in separate histories, then checking the amendment. The resolver returned both excerpts and pending state together. No timed manual trials, participating leads, customer requests or interviews. No measured time savings, false alarm rate or funding evidence. Parent can alternate methods with three leads under the three-minute correctness protocol and review 20 consecutive requests per PLAN §8 before claiming value.

## Live checks for phase 10

No authenticated site used. Matrix P0 Actual and Pass or fail remain blank for hosted observations. Record Pass or Fail with evidence for each observed row, preserving offline references and existing P1 exclusions. Parent must confirm app ownership, authorized sites and release permissions first. Verify the fingerprint above, run Forge lint on supported Node, check scopes and entity provisioning, and record the deployed version and link.

- SG01, SG37. Independent admin installs via distribution link on second site without developer credentials. Time guide through first comparison against ten minutes. Parent verifies signed-out public playback under five minutes and parity when video exists.
- SG02–06. Jira alone, same-site connection, three IDs and actual reviewer, non-admin denial, foreign URL and project rejection, ambiguous and duplicate paragraphs.
- SG07–15, SG36. Persist revision 1, fixed-estimate addition, deletion and negation, numeric edit, spaces and status, paraphrase, comment exclusion, ordered lists and links, unsupported and oversized actual ADF/storage. Repeat weekly to daily with unrelated page.
- SG16–23. Selected and unrelated publications, missing ID replacement, inaccessible history, private draft and no external writes, clarification through revert, revision 2 and reason-gated exception.
- SG24–30. Two tabs and accounts, simultaneous create, edits between preview and commit, lost response retry, conflicting ID reuse, revoked page access, wrong reviewer/project, 429 and timeout after success. Inspect returned payloads and UI for stale private content.
- SG31–33. Purge without source access, stale replay and concurrent writes, controlled expiry and physical cleanup on read, active mapping and reviewer changes including races.
- SG34–35. Hosted narrow keyboard navigation, focus after immediate and delayed responses, readable text without color. Time 50 warm checks per size plus separate cold starts, errors and end-to-end p95 against three seconds.

## Handoff

Evidence: evaluation.csv and sowguard-forge/tests/decisions.test.ts cover offline results for f8bf2b4ef33f. All 67 tests, typecheck, build, native bundles and offline schema passed.

Next: Phase 10 verify the full digest above and app identity with parent, lint and test the authorized candidate on two sites. Record SG01–37 live outcomes in evaluation.csv.

Attention: Local timings exclude Forge and network. Hosted access, storage races, cleanup, keyboard focus, latency, independent installation and video remain open. No buyer trials.

State: complete
