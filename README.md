# SOWGuard

SOWGuard is a planned Atlassian Forge app for delivery teams that review fixed-price work in Jira. It records the wording a reviewer approved and the Confluence scope clauses they checked. When a ticket changes, the reviewer can compare revisions and decide whether to accept the change or ask for clarification.

**Status** · Codegeist 2026 planning and Codex workflow setup. The Forge application has yet to be built.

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
