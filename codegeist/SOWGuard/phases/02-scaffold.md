# 02 · Scaffold Forge and the test harness

Role `sg_02_scaffold` · `gpt-6.2-sol` · medium\
Read [PLAN.md](../PLAN.md) sections 4, 7. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [01](./01-discovery.md)

## Parent preflight

Use local synthetic fixtures. No Forge login or registered app ID yet. The parent prefetches npm dependencies for offline use (@forge/react, bridge, api, resolver, kvs, manifest, React 18, TypeScript 5, tsx, Vitest, @types/node 24, @types/react 18, @xmldom/xmldom, diff and zod). Try npm install --offline --no-audit --no-fund if network access fails. If necessary the parent will install from the generated package.json. Local Forge CLI 16.1.0 is available via npm exec --offline --yes --package=node@24 --package=@forge/cli@16.1.0 -- forge --version. Defer authenticated operations to 10.

## Sub-phases

- [x] 02.1 Inspect the target directory before creation. Preserve existing app IDs and user work.
- [x] 02.2 Set up strict TypeScript, UI Kit, typed resolver entry points, build scripts and a lockfile in sowguard-forge.
- [x] 02.3 Declare Jira required and Confluence optional before deployment. Wire project settings and issue panel shells.
- [x] 02.4 Add deterministic synthetic test fixtures and run typechecks, tests and Forge lint where available. Record any missing registration separately.

## Exit test

Show a reproducible local build and passing smoke test. Record exact commands and any environment-only checks deferred to 03.

## Last-minute review

- [x] Never ship a placeholder app ID or commit credentials.

## Results · attempt aa2d7ae48d

- `sowguard-forge/` was absent on inspection. The parent had already started the task branch. Existing work outside the scaffold and this phase sheet was preserved.
- [manifest.yml](../sowguard-forge/manifest.yml) targets Forge Node.js 22, with Jira required and Confluence optional. It connects native Jira project settings and issue panel resources to one typed, runtime-validated status resolver. The starting scopes are read and app storage scopes. The shells report setup or unavailable states and serve no review records. See the [Forge compatibility reference](https://developer.atlassian.com/platform/forge/app-compatibility/) and [resolver reference](https://developer.atlassian.com/platform/forge/runtime-reference/forge-resolver/).
- The [lockfile](../sowguard-forge/package-lock.json) restored successfully with Node 24.24.0 and npm 11.20.0. npm reported transitive React peer, deprecation and install-script warnings. No approvals to run dependency scripts were needed for these checks.
- `npm run build` emitted JavaScript in `sowguard-forge/dist/`. `npm run typecheck` passed. Both `npm test` and `npm run test:smoke` passed 6/6. The [smoke test](../sowguard-forge/tests/scaffold.smoke.test.ts) invokes the actual handler with valid and invalid payloads and checks [synthetic ADF and storage-format versions](../sowguard-forge/tests/fixtures/scope.ts). The emitted resolver also passed an independent invocation. Forge's local native UI bundler emitted and verified HTML and JavaScript for both resources.
- Forge CLI 16.1.0 reported its version. Its lint command exited during macOS settings initialization with `Maximum call stack size exceeded` in `atomically`. The escalation request was rejected before execution. Direct checks with the CLI's manifest validator completed and reported exactly one error in both basic and strict modes, the missing registered `app.id`. The manifest omits that field. The scaffold contains no credentials. Generated dependencies and output are ignored.
- Phase 03 owns trusted Forge context and permissions, same-site connection with and without Confluence, actual current and historical page retrieval, and authenticated UI/bridge and consent checks when an authorized development environment exists. Parent and phase 10 own authenticated setup, registration, full lint rerun and deployment. Live evaluation runs were unavailable in 02, so there are no Pass or Fail entries to record in [evaluation.csv](../evaluation.csv).

### Commands from the workspace root

The offline run used the prefetched Forge CLI and Node binary already installed in the npm exec cache. The cache copy keeps npm's writes in temporary storage.

```sh
cd codegeist/SOWGuard/sowguard-forge
export PATH="$HOME/.npm/_npx/5372ec36bf36482a/node_modules/.bin:$PATH"
export SOWGUARD_FORGE_LIBS="$HOME/.npm/_npx/5372ec36bf36482a/node_modules/@forge/cli/node_modules"
mkdir -p "$TMPDIR/sowguard-npm-cache"
cp -cR "$HOME/.npm/_cacache" "$TMPDIR/sowguard-npm-cache/"
npm install --offline --no-audit --no-fund --cache "$TMPDIR/sowguard-npm-cache"
node --version
npm --version
npm ci --offline --no-audit --no-fund --cache "$TMPDIR/sowguard-npm-cache"
npm run build
npm run typecheck
npm test
npm run test:smoke
node -e 'const assert = require("node:assert/strict"); const { handler } = require("./dist/index.js"); handler({ call: { functionKey: "getScaffoldStatus", payload: { surface: "panel" } }, context: {} }).then(result => { assert.deepEqual(result, { status: "scaffold" }); console.log("Compiled resolver smoke passed"); });'
forge --version
FORGE_DISABLE_ANALYTICS=1 forge lint --verbose
NODE_PATH="$SOWGUARD_FORGE_LIBS" node -e 'const { validate } = require("@forge/manifest"); Promise.all([validate(true), validate(false)]).then(results => console.log(JSON.stringify(results.map(({ success, errors }) => ({ success, errors })), null, 2)));'
node --input-type=module -e '
import { access } from "node:fs/promises";
import { join } from "node:path";
const { NativeUIBundler } = await import(process.env.SOWGUARD_FORGE_LIBS + "/@forge/bundler/out/index.js");
const bundler = new NativeUIBundler(console);
for (const name of ["settings", "panel"]) {
  const { outputDir } = await bundler.bundle({
    appDirectory: process.cwd(),
    entryPoints: [{ name, path: "src/ui/" + name + ".tsx" }],
  });
  await Promise.all([access(join(outputDir, "index.html")), access(join(outputDir, name + ".js"))]);
  console.log(name + " bundle passed");
}
'
```

## Parent verification

After the worker exited, the parent reran Forge CLI 16.1.0 under Node 24 with an isolated temporary home and analytics disabled. Lint reached the registration check and stopped at the absent app ID. Full manifest schema validation passed on a disposable copy supplied with a synthetic ID. No synthetic ID was written to the project. This is an offline structure check only.

## Handoff

Replace each pending value with a concise result. Use file paths and observed outcomes. Include an owner and next action for open items. Use “None” only when checked. Mark the review box when the risk has been examined and either resolved or explicitly handed off.

Evidence: sowguard-forge/ restored offline and built. Typecheck and 6/6 smoke tests passed. Both native UI bundles and the emitted resolver passed. Reproduction commands are above.

Next: Phase 03 implement trusted site, caller and project checks. Verify connection, permissions and versioned reads on an authorized development site when available.

Attention: Forge CLI lint requires app registration. Parent and phase 10 add the registered app ID, rerun lint and verify deployment.

State: complete
