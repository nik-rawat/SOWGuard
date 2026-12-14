# SOWGuard

SOWGuard is an Atlassian Forge prototype for delivery teams that review fixed-price work in Jira. It records the wording a reviewer approved and the Confluence scope clauses they checked. When a ticket changes, the reviewer can compare revisions and decide whether to accept the change or ask for clarification.

**Status** · The Jira settings page, issue panel and review service are implemented. Local tests use synthetic data. The five-step approval workflow below passed on a connected Jira and Confluence development site on 14 December 2026.

The active [release reconciliation build](codegeist/SOWGuard/RELEASE-RECONCILIATION.md) adds a Rovo agent that maps an amendment to existing Jira delivery and QA work. The verified walkthrough below exercises the original approval flow. Agent execution and Jira repair results are tracked in the [reconciliation acceptance tests](codegeist/SOWGuard/RECONCILIATION-TESTS.md).

## Setup

### Prepare a development site

Use a Jira and Confluence sandbox on the same Atlassian site. If you need one, sign up for the [Atlassian Cloud Developer Bundle](https://go.atlassian.com/cloud-dev). Create a Jira software project and a Confluence space. Use an account that can install apps, administer the project, edit issues and publish and read pages.

### Install Forge and sign in

Install Node.js 24 and npm. From the repository root, run the following commands in your terminal.

```sh
cd codegeist/SOWGuard/sowguard-forge
npm ci
npm install -g @forge/cli
forge login
forge whoami
```

Follow the [Forge sign-in instructions](https://developer.atlassian.com/platform/forge/getting-started/) and enter your API token only at the local prompt. Verify the account shown by `forge whoami`. Keep the same working directory for the remaining commands.

### Deploy and install SOWGuard

Check `app.id` in `manifest.yml`. If you have contributor access to the registered app, keep its ID. For an independent copy, run `forge register` once in your own checkout and keep the new ID out of the shared manifest.

```sh
forge lint
forge deploy -e development
forge install -e development
```

For the first installation, select Jira, enter the sandbox hostname and review the requested permissions. For subsequent code-only updates, deploy again and refresh Jira. If permissions change, run `forge install --upgrade -e development` and review the changes.

### Set up the source and reviewer

1. In Atlassian Administration, open **Connected apps → SOWGuard (DEV) → Connections** for the test site. If Confluence shows **Not connected**, click **Connect** and review the permissions. Verify that both Jira and Confluence show **Connected**.
2. Create a Confluence page called **Northwind Delivery Scope**. Paste each line below as a separate plain paragraph. Keep the pipe characters and avoid tables or code blocks.

   > D-04 | A user may manually download customer records as a CSV file.

   > E-02 | Automated synchronization with an external CRM is excluded.

   > D-05 | The export includes customer name and account number.

3. Publish the page and copy its URL. In Jira, open **Space settings → Apps → SOWGuard**. Paste the URL or numeric page ID and click **Preview source**.
4. Check that the preview shows the page title, version and all three clause IDs. Select **Make me reviewer** and click **Save source and reviewer**. Wait for **Source and reviewer saved**.

## Testing

### Run local checks

From the Forge app directory, run the following checks.

```sh
npm run typecheck
npm run build
npm test
```

For a focused resolver check, run `npm run test:smoke`. The live steps below use the deployed Jira panel.

### Live test scenario

This walkthrough uses a manual CSV export to test what happens when someone adds hourly Salesforce synchronization after approval. Use synthetic data in a fresh sandbox project, with a new Confluence page and Jira task for each run. This keeps earlier reviews intact.

The examples below assume the first publication is version 1. Confluence page versions and SOWGuard approval revisions are separate counters.

### 1. Approve the original scope

Create a Jira task titled **Export customer records** with the description below. Set the original estimate to 8h if available and leave it unchanged throughout the test.

> Provide a manual CSV download.

On a new task, choose **View app actions → SOWGuard**. The panel opens below the description. Under **Awaiting first review**, select **D-04** and **E-02** only. Click **Approve current scope**, check the wording and source, tick the verification box and choose **Confirm decision**.

**Check** that the panel shows **Reviewed inputs unchanged** and accepted revision 1 against source v1.

### 2. Add a requirement in Jira

Append this sentence as a new paragraph in the same task description. Keep the original sentence and leave Confluence unchanged.

> Automatically synchronize customer records with Salesforce every hour.

Save the task and click **Recheck** in SOWGuard.

**Check** for **Review required**, one addition and zero removals. The added sentence should appear beside the reviewed evidence. E-02 still excludes automated CRM synchronization. The reviewer decides whether the new request conflicts with that clause.

### 3. Record a pending change request

Click **Prepare change request** and confirm. Check for **Pending decision recorded**. Revision 1 should remain in effect, with both the approval and pending request listed under **Recent decisions**.

### 4. Compare the revised Confluence scope

Edit the same Confluence page. Replace only E-02 with the following paragraph, keeping its ID.

> E-02 | Automated synchronization with Salesforce is permitted once every hour.

Publish the update and click **Recheck** on the Jira task.

**Check** that the current source is v2 while accepted revision 1 still references v1. E-02 should show its prior and current wording, D-04 should be unchanged, and the pending request should be marked **Outdated**.

### 5. Accept and verify revision 2

Keep **D-04** and **E-02** selected. Click **Accept revision**, review the new wording and confirm.

**Check** for **Reviewed inputs unchanged** and accepted revision 2 against source v2. Under **Recent decisions**, verify all three entries in newest-first order.

| Decision | Recorded result | Source |
| --- | --- | --- |
| Accept revision | Accepted revision 2 | v2 |
| Prepare change request | Recorded as pending | v1 |
| Approve current scope | Accepted revision 1 | v1 |

### Check for a stale approval in two tabs

After step 5, leave the original review intact. Use a separate synthetic task in the same project and keep Confluence at the hourly version.

1. Set the description to “Synchronize customer records with Salesforce every hour.” Approve D-04 and E-02, then open the same task in another tab. Check that revision 1 persisted.
2. In the second tab choose **Accept revision** and verify the preview. Leave the dialog open. In the first tab change “every hour” to “every 15 minutes” and save.
3. Confirm the older preview in the second tab. Expect **Reload and preview the latest inputs again.** Choose **Recheck**. The panel should show one removal and one addition. Only revision 1 should appear in the history.
4. Choose **Unclear requirement → Ask for clarification** and record the pending decision. Restore the original hourly description and reload. The diff should be empty and the clarification should be **Outdated**. Revision 1 should still be in effect.
5. Verify the restored wording and explicitly accept revision 2. Recheck for unchanged inputs and all three decisions.

See the [development observations](codegeist/SOWGuard/phases/10-release.md#development-observations) for the verified results on Forge development 2.4.0. Independent installation and release testing remain open.

### Review limits

The panel checks for changes when it opens or when you click **Recheck**. It displays up to 10 recent decisions.

- The comparison tracks summary and description. Comments, attachments, estimates, custom fields and off-platform requests are excluded.
- The reviewer decides what an edit means. Drafts stay private and the app sends no client messages.
- Use synthetic data only. The review stores approved Jira wording in Forge. Records expire after 30 days from a decision and cleanup occurs on access. Use **Purge review** to remove test records before changing the project mapping.
- The independent release candidate and project-wide review queue are still pending.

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
