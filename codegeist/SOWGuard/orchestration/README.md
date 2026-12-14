# Operating the SOWGuard Codex team

The [root orchestrator](../../../AGENTS.md) contains the phase index, final review checklist and attempt history. Each link opens an individual worker's checklist and handoff. Project-scoped [Codex roles](../../../.codex/agents/) define the specialist, model, reasoning effort and instructions. The active product spec is [PLAN.md](../PLAN.md).

## Start and resume

From the Atlassian workspace, ask Codex **“Run the next SOWGuard phase using AGENTS.md.”** For the whole sequence ask **“Run the SOWGuard build through the first blocker or completion.”** The same commands work from a terminal.

```sh
codegeist/SOWGuard/orchestration/run status
codegeist/SOWGuard/orchestration/run dry-run
codegeist/SOWGuard/orchestration/run next
codegeist/SOWGuard/orchestration/run all
```

- **status** validates role routing and lists progress. **dry-run** previews commands. Neither opens a worker.
- **next** opens one fresh worker at the first unchecked phase. **all** runs the same process serially until a failure, blocker or the last phase. These modes use the signed-in Codex account and consume model usage.
- The wrapper selects Python 3.11 or newer with the standard TOML reader. The local runner uses macOS/Linux process locking. It requires a signed-in Codex CLI with access to both requested models. No Git initialization, global model changes, trust changes or permission bypass flags are needed. Workers use the CLI workspace-write sandbox and its configured authentication and network policy. A missing handoff prints a short worker diagnostic to the terminal. A standalone CLI worker may lack tools available in a parent chat.
- Run from a terminal or a Codex session that can start child CLI processes. For a long-running phase keep the process alive until exit. To inspect progress read the current phase sheet. Do not start another copy. The runner locks simultaneous local dispatches.

## Lifecycle and context

A fresh `codex exec --ephemeral` receives only the role's instructions, phase path, attempt ID, worker protocol and the workspace's standard Codex instructions. The launcher explicitly reads the TOML role and passes its configured model and medium reasoning effort. It does not rely on implicit role selection. It streams no full conversations back to the parent. The worker can read relevant files, which are shared across phases. It has no inherited parent transcript. Additional subagents are disabled for that CLI invocation.

The worker finishes by updating its own Markdown checklist and exiting. The CLI's ephemeral mode skips saving a resumable local session. It does not erase application files, tool artifacts, provider records or external changes. The parent gets a short result, and the next worker starts after the previous process exits. No model substitution, background scheduler or automatic publication is configured.

| Work | Model at medium effort | Phases |
|---|---|---|
| Planning, exploration, technical investigation, complex implementation and independent review | GPT-6.3 Astra | 01, 03, 04, 05, 07, 09, 10, 12 |
| Scaffold, UI wiring, bounded optional integration, documentation and submission evidence | GPT-6.2 Sol | 02, 06, 08, 11, 13 |

A Sol worker needing substantial investigation should record the specific problem for the parent. Reopen the applicable Astra phase for the investigation. Never silently change a role's model. For requested changes or explicit authorizations, the parent records the relevant constraints in the affected sheet before dispatch. Handle interactive approvals or external actions through the authorized parent session and record a sanitized result. Never place tokens or private links into the public checklist.

## Checkpoint format

Every phase has a stable path. Preserve the headings and one occurrence of each handoff field. Use lowercase `[x]` for completed boxes, `[ ]` otherwise. Keep only one line for each field. Put longer evidence, test output summaries and retry notes above the Handoff section.

```text
Evidence: relative path and actual check result
Next: one concrete next action and owner
Attention: unresolved concern and owner, or None after review
State: complete
```

Valid states are `pending`, `blocked` and `complete`. A worker may finish with a documented follow-up only when the exit test allows it. Leave the box open on a failure. The runner checks the process exit, checklist structure, required handoff and release matrix, then updates the index and logs the attempt. It cannot verify the truth of written claims. The parent and final reviewer must inspect underlying evidence.

From phase 10, SG01–SG36 require Pass with observed results and evidence. SG38–SG42 require Pass or Omitted with a documented reason and evidence. SG37 becomes mandatory in phase 13 only after public playback, installation and actual submission confirmation can be verified. Completing a run does not tick the parent review items.

## Recovery

1. On HOLD, review the reported sheet and attention note. For a missing CLI, account, permission, site or test fixture, resolve the exact prerequisite and document what changed. An interrupted START without an outcome requires checking for an active process and inspecting partial writes or remote actions before retrying.
2. Run **next** to retry the first unfinished phase with a new process. Preserve valid checks and add retry notes. If the worker completed the sheet but the release gate failed, fix missing evidence and rerun the gate. Never resume an old session or assume a timed-out write failed.
3. If a checked phase needs revision, reopen its index checkbox and all later index rows. Reset affected sheets to `State: pending`, uncheck invalidated work and mark outdated matrix evidence for retest. Keep the prior attempt log. Run **status**, then **next**. The runner rejects out-of-order progress.
4. Recheck the final review items against the exact frozen build. The checklist is separate from Devpost submission. User-authorized publishing and human account steps are handled outside the worker loop.

## Offline verification

```sh
python3.15 -B codegeist/SOWGuard/orchestration/test_runner.py
```

Use any local Python 3.11+ interpreter. The tests use a fake Codex executable in disposable copies, validate phase order and routing, simulate failures and verify that release evidence is required. No real worker or remote site is used by the tests.

Codex references — [Subagents and custom roles](https://developers.openai.com/codex/subagents/), [non-interactive mode](https://developers.openai.com/codex/noninteractive/) and [project instructions](https://developers.openai.com/codex/guides/agents-md/).
