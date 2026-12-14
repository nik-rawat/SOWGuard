# Try SOWGuard on a fresh Jira issue

**Release draft** — Replace the installation placeholder and verify the exact UI labels on the production build before sharing. Remove these draft instructions and any unavailable optional features.

**Goal** — Approve a manual CSV export, add a synchronization requirement without changing the estimate, and see the exact words that need another decision. Use synthetic data in a sandbox. Target setup and first result within ten minutes.

## 1. Install and authorize

1. As a site admin, open **[insert tested Forge installation URL]**. Install SOWGuard in Jira and connect Confluence on the same cloud site. Review and accept the permissions.
2. Use a sandbox Jira project where you can administer the project, create and edit issues, and a Confluence space where you can publish and read pages. For the short demo use the same account as project admin and reviewer.
3. Rovo is optional for the assistant step. The review itself uses Jira and Confluence. No external service credentials or customer contracts are needed.

## 2. Publish the example scope

Create a normal published Confluence page titled **Northwind delivery scope**. Paste each of these lines as a separate plain paragraph. Leave the pipe symbol in each line. Avoid code blocks and tables.

> D-04 | A user may manually download customer records as a CSV file.

> E-02 | Automated synchronization with an external CRM is excluded.

> D-05 | The export includes customer name and account number.

Publish the page. Copy the page URL. Open **Jira project settings → SOWGuard**, paste the URL, preview the three clauses, choose **Make me reviewer** and save. The version number can differ from the examples in the video.

## 3. Record the original request

Create a new task with the following values.

| Field | Value |
|---|---|
| Summary | Export customer records |
| Description | Provide a manual CSV download. |
| Original estimate | 8h, if enabled. Leave the estimate alone for the rest of the exercise. |

Open the task. Click **SOWGuard** in the issue's app controls. Select **D-04** and **E-02**. Review the summary, description and source version, then choose **Approve current scope** and confirm.

**Expected** — The panel shows revision 1 and reviewed inputs unchanged. Refresh the issue and confirm the decision persists.

## 4. Make a change the estimate misses

Edit the same task. Append this line to the description and save.

> Synchronize customer records to Salesforce every hour.

Open SOWGuard and select **Recheck**. The new line should appear as an addition beside the previous wording and E-02. The panel should require review. An unchanged estimate does not suppress this finding.

Choose **Prepare change request**. Inspect the private draft and confirm the pending decision. No client email, Jira comment or invoice should be created. Refresh. Revision 1 remains the accepted baseline. The change is still pending.

**Optional agent test** — In Rovo select SOWGuard Review Assistant. Replace DEL-18 with the actual task key and ask “What changed on DEL-18 since approval? Cite the reviewed clause and draft one question for the client.” Check the cited text against E-02. The agent never approves or sends a reply.

## 5. Revise the reference and resolve the decision

In the same Confluence page replace E-02 with the following text and publish the change.

> E-02 | Hourly outbound Salesforce synchronization is included. Bidirectional synchronization is excluded.

Recheck the Jira issue. The panel should flag a source revision as well as the ticket edit. Verify the new wording. A new page version alone cannot approve a request.

For this synthetic exercise, assume the delivery lead independently verified the amendment. Choose **Accept revision**, preview both inputs and confirm. Expect accepted revision 2, a record of the earlier decision and no current wording difference.

## 6. Try a counterexample

- **A new number** — Change “every hour” to “every 15 minutes” in the Jira description. It should require review again.
- **A competing edit** — In tab A open a decision preview. In tab B edit and save the description. Return to A and confirm the older preview. Expect a reload request, with no accepted revision for the obsolete preview.
- **Coverage limit** — With unchanged reviewed fields, add only a Jira comment asking for a mobile app. Recheck. The app should report unchanged tracked inputs and make the comment exclusion clear.
- **Restricted access** — An additional Jira editor who is not the designated reviewer should receive no private historical text or clause details.

## Troubleshooting and cleanup

If the panel button is missing, check issue edit permission and the app menu. If the page is unavailable, check the same-site connection, published URL and reviewer access. If clauses are missing, confirm plain paragraphs and unique IDs. If earlier text is unavailable, use the current accessible page and perform a fresh review. A source outage should display an unavailable state.

Use **Purge review** on the sandbox issue to clear SOWGuard records, then remove the sandbox mapping if desired. Remove only the test page and issue you created. Purging SOWGuard does not remove Jira or Confluence history.
