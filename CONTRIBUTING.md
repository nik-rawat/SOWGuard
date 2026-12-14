# Shipping a SOWGuard change

Use one focused branch and one pull request for each independently reviewable change. A full orchestration run can use one branch when the phases form a single deliverable. The parent Codex session owns Git operations. Workers only edit their assigned files and record evidence.

## 1. Pull before creating a branch

Start with a clean working tree. Run this from the repository root before editing or launching any phase that writes files.

```sh
scripts/branch start codex/feat/review-scope-changes
```

This switches to `main`, pulls with `git pull --ff-only origin main`, checks that local and remote main agree, and creates the new branch. If a branch already exists, inspect its work before continuing. Never reset, stash or overwrite someone else's edits automatically.

Use `codex/<type>/<short-kebab-case-name>`. Choose a specific outcome, e.g. `codex/fix/reject-stale-approval` or `codex/docs/judge-walkthrough`. Supported types are `feat`, `fix`, `docs`, `test`, `refactor`, `chore`, `ci`, `build`, `perf`, `style` and `revert`.

## 2. Commit one logical change

Stage only intended paths. Review `git diff --cached` and run `git diff --cached --check`. Keep private data, credentials, unrelated plans and generated files out of commits.

Use one line, at most 72 characters, in the form `type(optional-scope): imperative summary`. Use a lowercase verb, no trailing period, no body or generated attribution. Explain the outcome. Avoid vague messages like “updates” or “fix stuff”.

```sh
git commit -m "fix(approval): reject decisions based on an outdated issue"
```

## 3. Pull, rebase, test and push

Run relevant feature tests, type checks and Forge lint for affected app code. With a clean tree run the helper before every push, including follow-up commits.

```sh
scripts/branch push
```

The helper checks the remote feature tip, runs `git pull --rebase origin main` while on the feature branch, validates commit messages, checks whitespace, validates agent routing and runs the offline orchestration tests. It pushes only the current Codex branch. Re-run affected application checks if rebasing changed their inputs. Never push directly to main.

If there is a conflict, inspect it, resolve only understood changes, stage resolved paths and use `git rebase --continue`. Use `git rebase --abort` to restore the pre-rebase state if needed. Stop on unexpected remote work. A rewritten, previously published personal branch requires an explicit lease on the previously observed remote tip. Never use plain force or rewrite a shared branch.

## 4. Write the pull request

Run `scripts/branch verify` immediately before PR creation. It checks the pushed commit and the latest remote main. If main moved ahead, repeat step 3. Reuse an existing open PR for the branch.

Use a concise, sentence-case title starting with a verb. Describe what changes for the reader, ideally within 72 characters. Example title — **Ask for a fresh review when approved scope changes**.

Fill in the [PR template](.github/pull_request_template.md). Remove the comments, keep the four headings, and write in plain language. Include actual results and gaps. Avoid dumping commit logs. For example, an application PR could read as follows.

> **Why**
>
> A delivery lead can approve one version of an issue while another person edits it.
>
> **What changed**
>
> Saving now compares the latest issue with the preview. A stale preview prompts the reviewer to reload.
>
> **How to verify**
>
> Open the approval dialog, edit the issue in a second tab and confirm the older preview. Expect a reload prompt and no new approval. Include the actual test result before publishing.
>
> **Risks and follow-up**
>
> A small wording change also requires a fresh review. Revert this PR to restore the previous behavior.

Save the filled body outside the repository and supply its path in `PR_BODY`. Open a ready PR only when the change is authorized for publication and checks pass. Use a draft for incomplete work and leave auto-merge off.

```sh
scripts/branch verify &&
gh pr create --base main --head "$(git branch --show-current)" \
  --title "$PR_TITLE" --body-file "$PR_BODY"
```

## 5. Enable GitHub auto-merge on every ready Codex PR

Confirm the PR targets this repository's main branch, the head matches the intended branch, and the diff and checks are satisfactory. Never bypass required checks, a requested review or a hold. Use the existing one-line commit subject for a single commit, or write an equivalent one-line summary for a multi-commit squash.

```sh
scripts/branch verify &&
gh pr merge "$PR_NUMBER" --auto --squash --match-head-commit "$(git rev-parse HEAD)" \
  --subject "$SQUASH_SUBJECT" --body ""
gh pr view "$PR_NUMBER" --json url,state,autoMergeRequest,mergeCommit
```

Repository-level auto-merge must be enabled. GitHub can merge immediately when all requirements are met. Otherwise confirm the PR is queued and report what remains. Do not use `--admin`. Recheck the head and auto-merge status after any new push. Once merged, switch to main with a clean tree and run `git pull --ff-only origin main`. Report the PR URL and actual outcome.
