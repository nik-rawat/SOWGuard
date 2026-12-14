# SOWGuard

SOWGuard is an Atlassian Forge prototype for delivery teams that review fixed-price work in Jira. It records the wording a reviewer approved and the Confluence scope clauses they checked. When a ticket changes, the reviewer can compare revisions and decide whether to accept the change or ask for clarification.

**Status** · The Jira settings page, issue panel and review service are implemented. Local tests use synthetic data. Verification on connected Jira and Confluence sites is pending.

## Check the app locally

Use Node.js 24 and npm from the repository root.

```sh
cd codegeist/SOWGuard/sowguard-forge
npm ci
npm run typecheck
npm run build
npm test
```

For a focused resolver check use `npm run test:smoke`. Run `forge lint` with an authenticated Forge CLI and access to the registered app. The app uses native UI Kit surfaces hosted in Jira. The TypeScript build alone does not start a web server.

## Try the workflow

On an authorized sandbox with both products connected, follow the [synthetic walkthrough](codegeist/SOWGuard/JUDGE-GUIDE.md). A project administrator designates themselves as reviewer and selects a Confluence page. In an editable Jira issue, the reviewer chooses clauses and confirms a baseline. Modify the issue description and use **Recheck** to review the additions and removals.

- The comparison tracks summary and description. Comments, attachments, estimates, custom fields and off-platform requests are excluded.
- The reviewer decides what an edit means. Drafts stay private and the app sends no client messages.
- Use synthetic data only. The review stores approved Jira wording in Forge. Records expire after 30 days from a decision and cleanup occurs on access. Use **Purge review** to remove test records before changing the project mapping.
- The release candidate focuses on manual review. The optional Rovo assistant and review queue are deferred.

## Project files

- [Branch, commit and pull request workflow](CONTRIBUTING.md)
- [Implementation and release plan](codegeist/SOWGuard/PLAN.md)
- [Judge walkthrough and synthetic example](codegeist/SOWGuard/JUDGE-GUIDE.md)
- [Acceptance test matrix](codegeist/SOWGuard/evaluation.csv)
- [Codex phase checklist](AGENTS.md)
- [Agent workflow and recovery guide](codegeist/SOWGuard/orchestration/README.md)

## Inspect the workflow

From the repository root on macOS or Linux with Python 3.11 or later, run these commands to check progress and preview the agent sequence without starting a worker.

```sh
codegeist/SOWGuard/orchestration/run status
codegeist/SOWGuard/orchestration/run dry-run
```

Use synthetic examples for development. Keep real agreements, private installation links and credentials out of commits.
