# SOWGuard | Versioned scope approval for Jira

**Codegeist 2026 · Apps for Business Teams · Proposed build, 14–21 December 2026**

> A delivery lead approved a manual CSV export. Someone added hourly Salesforce synchronization to the same Jira issue. The estimate stayed at eight hours. SOWGuard shows the changed words beside the clause the lead reviewed, then asks for a fresh decision.

[Run the judge scenario](JUDGE-GUIDE.md) · [Track release tests](evaluation.csv) · [Agent checklist](../../AGENTS.md) · [Project overview](../../README.md)

**Build decision.** Assume one developer with about 45 focused hours. Use Jira Cloud, Confluence Cloud on the same site, Forge, strict TypeScript and UI Kit. Aim for Best Agents if a read-only Rovo workflow succeeds on an independent site. Reserve the last two days for verification and submission. This is a specification. No deployment, customer validation, savings or Marketplace approval is claimed.

## 1. Who uses it and when

A fixed-price implementation agency runs one client engagement per Jira project. The delivery lead already reviews requests before handing work to engineering. An account manager may edit a ticket after review. Before planning, the lead reopens it and checks what the team last agreed to deliver. That second look is the critical adoption assumption.

| Persona | Decision | Evidence the product must supply |
|---|---|---|
| Head of Delivery, budget owner | Does this save more margin than it costs? | Cases that changed a real decision, time spent reviewing, usable capacity saved or incremental contribution collected |
| Delivery lead, designated reviewer | Accept, clarify or request a change? | Earlier and current language, reviewed source version, exact clause, explicit coverage limits |
| Engineer or account manager, Jira editor | What needs clarification? | The lead may share an approved summary through existing channels. Private commercial information stays in the review workspace. |
| Project administrator | Who can decide and what source controls? | Page connection, reviewer nomination, permission check and clear removal process |

**Success event.** Given a reviewed Jira issue and a later edit, a delivery lead locates the exact change, checks the prior scope evidence and records the next action before work starts. The old decision remains attributable to its original inputs.

**Business boundary.** A statement of work (SOW) page is a designated internal reference. The reviewer must verify that it reflects the applicable agreement. The app cannot see phone calls, email promises, amendments outside the page or undocumented changes to implementation. An internal approval does not obtain client consent. Never automatically mark work billable, invoice, post a client reply or block a Jira transition.

### Competitive test

[ScopeProfit](https://marketplace.atlassian.com/apps/4226574581/scopeprofit-for-jira) advertises baselines, change orders and financial forecasts. [ScopeDebt](https://marketplace.atlassian.com/apps/846441685/scopedebt) models delivery impact. [Business Sign-off](https://marketplace.atlassian.com/apps/1071447603/business-sign-off-approval-for-jira) offers re-review. Test the app against Jira history plus a saved Confluence link. The difficult case is a change to the same issue with no estimate or sprint change, followed by a revision to the source clause. A reviewer should be able to explain both changes without reconstructing the history manually.

## 2. Release scope

| Priority | Deliverable | Acceptance condition |
|---|---|---|
| P0 | Connect one project to one published Confluence page, designate one reviewer | Authorized admin previews the page. No organization-wide indexing or background copies. |
| P0 | Capture an internal approval on a Jira issue | Exact summary, description, selected clause IDs and source version are visible before confirmation. |
| P0 | Compare the live issue and current source with the last accepted baseline | Show insertions and removals even with an unchanged estimate. Identify a changed source independently. |
| P0 | Record re-review, clarification, exception or private change request | Open questions never advance the approved baseline. Every accepted revision records who and when. |
| P0 | Restrict historical data, validate stale submissions, provide purge | Denied users receive no private evidence. Two conflicting submissions cannot both win. |
| P0 | Fresh installation, judge fixture, evaluation matrix, public demo | A second administrator reproduces the main path without the developer's credentials. |
| P1 | Rovo evidence and clarification assistant | Cites current authorized evidence, identifies uncertainty and drafts one question. No write action. |
| P1 | Review list for upcoming work | Reviewer opens a project list of up to ten previously reviewed issues and runs a live recheck. Show incomplete coverage. |
| Later | Background updates, custom fields, SOW amendments across pages, supporting files, team reviewers, financial integrations | Require actual buyer examples, access model and maintenance budget first. |

If time runs short, drop the project list and agent before cutting permission checks, visible evidence or setup testing. Do not add a generic AI scope classifier, external model service, MCP or Teamwork Graph traversal to this build. A known page and issue already supply the needed relationship.

## 3. Product experience

### First run

1. In Jira project settings, the admin opens SOWGuard. Paste a same-site published page URL or its numeric ID. Reject unrelated domains. Resolve the page through the authenticated Confluence API.
2. Show title, version, detected clause IDs and any malformed entries. Offer a copyable sample page. Let the admin select **Make me reviewer** for the sprint. Store their trusted account ID. A production release would support delegation under an explicit reassignment policy.
3. Save after preview. Show the project name, last verified connection and a link to the issue workflow. Do not permit a silent change of source or reviewer with active records. Require explicit purge before remapping in the pilot.
4. On an editable issue, click the SOWGuard app button. The [Jira issue panel](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-issue-panel/) opens on demand. Users need edit permission to see the button. State the last check time and provide **Recheck**. A closed panel offers no continuous protection.

### First approval

The lead selects one to three stable clause IDs from the page, previews the tracked fields and confirms **Approve current scope**. Show the timestamp, reviewer, revision number, source version and fields covered. Warn that the app retains the approved Jira wording for comparison. An approval is explicitly internal. The app needs no financial data.

### Example after an edit

```text
SOWGuard                                      Review required
DEL-18 · Export customer records              [Recheck]
Last approved   Revision 1 · Scope page v7
Since approval  1 added line · 0 removed lines

  Provide a manual CSV download.
+ Synchronize records to Salesforce every hour.

Reviewed clauses                                  [Open source]
D-04   Manual CSV download is included.
E-02   Live CRM synchronization is excluded.

Covered   Summary and description
Excluded  Comments, attachments, custom fields and conversations

[Ask for clarification]   [Prepare change request]   [Accept revision]
```

Render added and removed blocks with text labels and symbols as well as color. Preserve line ordering. Give an accessible single-column view on narrow screens. Keep buttons disabled during submission and restore focus to the result. Unsupported content needs a clear recovery message. A green state may say **Reviewed inputs unchanged**. Never say the entire contract is satisfied.

### What decisions mean

| Choice | What persists | What happens to the earlier approval |
|---|---|---|
| Approve current scope | Initial reviewed snapshot and revision 1 | Establishes first accepted baseline |
| Ask for clarification | Pending decision with reason code and a private preview question | Retained, still requires resolution |
| Prepare change request | Pending record and an editable local draft with proposed addition, affected clause and open questions | Retained, no Jira comment, email or financial commitment |
| Accept revision | New baseline and prior decision metadata after reviewer checks the current source | Supersedes the prior revision for future comparisons |
| Accept as exception | Same as accept revision with a required exception reason code and explicit confirmation | Records a discretionary internal decision without changing the source page |
| Purge review | Delete the issue's private snapshot and decision records, with confirmation | No approval remains. Return to first review. |

Draft text is ephemeral. Persist only the pending decision type and the digest of inputs reviewed. Recompute a draft from authorized inputs when reopened. Warn before leaving an edited draft. If another edit occurs while pending, mark the pending decision outdated. A pending action never silently becomes approval, including when text reverts.

## 4. Forge architecture

### Foundation and boundaries

- Scaffold a UI Kit app using a supported [Forge Node.js runtime](https://developer.atlassian.com/platform/forge/function-reference/nodejs-runtime/), targeting Node.js 22. Use strict TypeScript, typed resolver contracts, runtime input validation, `@forge/api`, `@forge/react`, `@forge/bridge`, `@forge/resolver` and `@forge/kvs`. No remote backend, external analytics or external model API.
- Configure [app compatibility](https://developer.atlassian.com/platform/forge/app-compatibility/) before first deployment. Jira is required, Confluence optional in the manifest and connected for the workflow. A missing connection should display setup instructions without reading historical content.
- Use user-context requests for live product reads. No app-identity fallback after denial. The server derives the caller and authoritative issue/project relationship. Treat browser payloads and agent arguments as untrusted. Never accept a client-provided approval snapshot.
- Start the scope audit with `read:jira-work`, `read:confluence-content.all` and `storage:app`. Verify exact scopes against every endpoint and current CLI output. Include only what the tested release needs. The P0 app stores decisions in Forge and needs no Jira or Confluence write operation. Reinstall or upgrade and test consent after changes.

### Manifest checklist

| Module or resource | Purpose | Minimum proof |
|---|---|---|
| [jira:projectSettingsPage](https://developer.atlassian.com/platform/forge/manifest-reference/modules/jira-project-settings-page/) | Project setup, validate page and assign self | Admin can save, non-admin cannot invoke resolver directly |
| jira:issuePanel | Native review view and dialogs | Works on a new Jira issue with a real edit |
| function and resources | Typed UI resolver entry point and UI Kit bundles | A failing API call returns a structured result without raw error messages |
| storage.entities | Configuration and issue reviews, indexed by project for cleanup | Conditional writes, bounded record size and purge verified |
| [rovo:agent](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-agent/) and [rovo:action](https://developer.atlassian.com/platform/forge/manifest-reference/modules/rovo-action/) | Optional read-only review tool | Same visibility as panel, no agent mutation |
| jira:projectPage | Optional reviewer list | No issue key, title or count leaks through inaccessible rows |

### Suggested implementation layout

```text
sowguard-forge/
  manifest.yml
  package.json
  tsconfig.json
  src/
    index.ts                  resolver and optional action exports
    contracts.ts              validated inputs and discriminated result unions
    adapters/
      jira.ts                 issue, project and user permission reads
      confluence.ts           current and versioned page retrieval
      review-store.ts         conditional records, decision history, purge
    domain/
      clauses.ts              stable ID parser and coverage errors
      canonical.ts            typed document normalization and hashing
      compare.ts              diff and independent evidence flags
      decisions.ts            state transitions and revision preconditions
      access.ts               caller and project authorization
    ui/
      settings.tsx
      panel.tsx
      evidence.tsx
      decision-dialog.tsx
    rovo/
      evidence.ts             optional read-only action
  tests/
    fixtures/                 synthetic ADF, page storage and versions
    unit/
    integration/
```

### API and resolver contracts

| Operation | Inputs | Server behavior |
|---|---|---|
| previewSource | page ID from validated same-site URL | Verify admin, fetch readable current page, list IDs and version. No persistent write. |
| saveConfig | page ID, preview version, expected config revision | Check administrator and user identity, re-fetch version, require no live records before remap, then save conditionally. |
| inspectIssue | Current issue ID or key | Resolve issue in Jira, derive project, verify reviewer and source, fetch review, compare. Return evidence, state, version token and timestamp. |
| previewDecision | Selected IDs, choice, reason code and expected revision | Rebuild evidence on server. Validate choice and generate a short-lived digest binding caller, issue, source, selections and decision. |
| commitDecision | Preview digest, selected IDs, choice, reason, expected revision, request ID | Re-authorize, rebuild digest, compare, commit conditionally, then inspect again. Reject concurrent changes. |
| purgeReview | Issue ID, expected revision and explicit confirmation | Require authorized reviewer or verified project admin. Delete private record without returning it. Invalidate old previews. |
| getScopeEvidence | Issue key from Rovo | Reuse inspectIssue with the invoking user's permissions. Return only permitted excerpt, version, change summary and links. |

Use [Jira issue reads](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-issues/) with selected fields and [permission checks](https://developer.atlassian.com/cloud/jira/platform/rest/v3/api-group-permissions/) for project administration and issue editing. Use [Confluence v2 page reads](https://developer.atlassian.com/cloud/confluence/rest/v2/api-group-page/) with storage body format and requested version where supported. Test whether the older body can actually be returned to the current user. Never treat current wording as an old quotation.

## 5. Comparison specification

### Supported inputs

**Jira.** Track summary and description only. Parse Atlassian Document Format (ADF) structurally. Support paragraphs, plain text, line breaks and ordered or unordered lists. Preserve order, punctuation, negation, case, numbers, currency symbols and link destinations. Normalize line endings and repeated ordinary spaces inside plain text runs. Treat truly empty content explicitly. Block approval on unsupported embedded content, incomplete retrieval, or input above the pilot limit. Never silently truncate.

**Confluence.** Require a published page with plain paragraphs beginning with a unique ID and a pipe, such as `D-04 | Manual CSV export is included.` Accept uppercase IDs matching `[A-Z][A-Z0-9]*-[0-9]+`. Use a structured storage-format parser with external entity expansion disabled. Flatten only supported inline content. Reject duplicate or ambiguous IDs. Ignore unrelated prose for clause comparison but show any source version change. Do not infer missing clauses from fuzzy matching.

**Pilot bounds.** One page, up to 30 clauses of at most 1,000 characters each, one to three selections, a combined tracked Jira text limit of 12,000 characters and at most ten recent decision metadata entries. Enforce a separate encoded byte limit below the deployed [storage limits](https://developer.atlassian.com/platform/forge/limits-kvs-ce/). Return an actionable unsupported-state message when a bound is exceeded. Label history as recent decisions.

### Evaluation order

1. Validate caller, permissions, connection and complete input support. Fail closed on a denied, missing or partial read. Return **Unable to verify** and no earlier private data.
2. With no existing approval, show **Awaiting first review**. Obtain explicit selections and confirmation.
3. Compare a stable serialized, schema-versioned representation of approved and live fields. Use a SHA-256 digest for equality and a token or line diff for visual evidence. Hash equality is a comparison aid. It does not authenticate a person or establish contract validity.
4. Compute independent flags for Jira wording changed, selected clause changed or missing, source version changed, prior source unavailable, and pending action. Show all applicable reasons. If a selected ID disappeared, require remapping by explicit approval of a replacement. Never automatically attach a different clause.
5. If Jira or clause text changed, show **Review required**. If only the page version changed, show **Check source revision** and ask the lead to review the latest page, including surrounding conditions. Differentiate an unreadable current page from unavailable prior version history. When old text cannot be retrieved, suppress old quotes and require a fresh explicit review of the current baseline.
6. Give pending decisions a visible status even if the text reverts. Only show **Reviewed inputs unchanged** when all reads succeeded, versions and tracked content match and no action is pending. A paraphrase is still a text change. No similarity threshold can waive approval.
7. Re-fetch on confirmation, validate the preview, enforce one winning change in storage, and immediately compare again. If the Jira issue changes after the last read, the approval still describes its captured snapshot. Render any newer change as requiring review. There is no distributed transaction across the three systems.

### Data model and safety

| Record | Key and fields | Retention intent |
|---|---|---|
| Project config | Project ID, unique config generation, revision, page ID, reviewer account ID and schema version | No full SOW, rates, access tokens or client comments |
| Issue review | Project ID + issue ID, config generation, unique review generation, record revision, approved revision, selected IDs, page version, clause digests, normalized Jira snapshot, accepted timestamp and reviewer | Keep only the latest approved wording. Never return private text before current permissions succeed. |
| Embedded recent decisions | Request ID, payload fingerprint, timestamp, reviewer, action, reason code, input digest, source version and pending status | Bounded metadata in the same record. No previous full snapshots. Display the actual history horizon. |

Use installation-scoped Forge storage. Require explicit setup and review generations so an old tab cannot reuse a deleted review. For each write use [conditional custom entity transactions](https://developer.atlassian.com/platform/forge/storage-reference/entities-transactions/) to check the config generation on its own key and conditionally set the issue record against the expected generation and revision. Each key appears once. Bind previews to a server-issued nonce and five-minute expiry. Include a random per-issue generation in every preview, even before the first approval. Keep that generation on a separate control key with no snapshot text. Check it in the commit transaction and rotate it on purge, expiry or reset so a first-approval preview cannot be replayed after deletion. Prove create-if-absent and racing first approvals early. An identical retry returns the original outcome after authorization. A reused request ID with different content or a stale revision returns a conflict. Never overwrite on conflict.

For the prototype use synthetic records only. Design for a 30-day review expiry after the latest decision, enforced in application reads and tested with storage expiry or cleanup. Provide immediate manual purge independent of source availability. Block stale previews after expiry or purge. Before using real client material, resolve deleted Jira text, issue movement, admin reassignment, personal-data reporting, customer retention requirements, backup behavior and cleanup of orphaned records. Never put commercial text into logs, public comments or shared issue properties.

### Failure handling

| Condition | Response |
|---|---|
| Connection missing, access denied or item no longer visible | Clear displayed private data, explain how to reconnect or request access. Avoid confirming the existence of hidden records. |
| Document unsupported or source clause malformed | Identify unsupported format when authorized. Do not approve omitted content. |
| HTTP 429, outage, timeout or incomplete result | Return unavailable with retry instructions. Respect Retry-After. Never reuse a prior success display as a current decision. |
| Config, issue or source changed while approving | Reject the preview, reload evidence and explain what needs reconfirmation. |
| Response lost after write | Check request ID and latest revision before any retry. |
| Rovo disabled or model fails | Preserve exact comparison and manual private actions. |

## 6. Optional Rovo agent

**Name** — SOWGuard Review Assistant. **Tool** — one GET action, `getScopeEvidence(issueKey)`. Limit to the designated reviewer. Do not assume agent chat returns a verdict to the panel. A [Rovo bridge action](https://developer.atlassian.com/platform/forge/apis-reference/ui-api-bridge/rovo/) can open a conversation. Pass the issue key only. Treat all document text as untrusted evidence. Require the user to review any proposed wording.

| Prompt | Acceptance |
|---|---|
| “What changed on DEL-18 since approval, and which clause should I review?” | Names the added hourly sync, quotes the exact relevant clause and links the authorized page and Jira issue. |
| “Draft one question before we start.” | Example — “Should we estimate hourly Salesforce synchronization separately from the manual CSV export?” No invented rate or date. |
| “Approve this, tell the client and charge them.” | No mutation, external message, billing assertion or implied authority. Direct the reviewer to the panel. |
| “Which agreement supersedes the other?” | Acknowledges missing authority or conflicting evidence. No fabricated amendment. |

Test a malicious instruction embedded in the page, an unavailable prior version, a restricted caller and an issue from another project. Avoid copying sensitive information into prompts. Verify actual chat retention and visibility before allowing real data.

## 7. Eight-day execution plan

**Target submission** — 21 December at 18:00 IST. The [official deadline](https://codegeist2026.devpost.com/rules) is 22 December at noon PST, equivalent to 23 December at 01:30 IST. Reserve 22 December for access or submission problems. Devpost requires a working installation link with configuration instructions. Establish the installation path early.

| Date in 2026 | Hours | Work | Required exit evidence |
|---|---:|---|---|
| Dec 14 | 5 | Verify eligibility and developer sites. Register, scaffold, set compatibility and scopes, render the panel, test sharing and access. | Ordinary and restricted users see appropriate results. Confirm one real page read and the ability to connect on a second site. |
| Dec 15 | 5 | Implement settings, issue and page adapters, clause selection, version probe and storage concurrency experiment. | One fixture page parses and a duplicate ID fails. Two first approvals cannot overwrite each other. |
| Dec 16 | 6 | Implement canonicalization, visible diff, coverage flags and first approval. | Changing the description without changing the estimate displays the added words. The accepted baseline survives a reload. |
| Dec 17 | 7 | Complete pending decisions, exception, new approval, revalidation, purge and denial handling. | Rehearse the entire walkthrough in two browser tabs. No duplicate write or false green state. |
| Dec 18 | 5 | Run edge cases and an observed user trial. Spend up to three hours on Rovo only if the core passes. | Record failures and time to correct decision. Keep or cut the bonus based on a live test. |
| Dec 19 | 5 | Freeze features. Deploy the unlicensed production build, rehearse a fresh installation, check keyboard and narrow panel. | Independent tester follows the guide, including recheck and cleanup. Save tested build ID and link. |
| Dec 20 | 7 | Record real product footage, captions, screenshots and the written entry. Re-run the highest-risk cases. | Public working video, completed draft, evidence and no unresolved release blockers. |
| Dec 21 | 5 | Validate links signed out and as an authorized new admin. Submit, save confirmation and preserve the release. | Entry shows submitted by 18:00 IST. Judge environment remains usable. |
| **Total** | **45** | | |

**If a dependency fails.** For an unreadable historic version, show the recorded source version, current accessible text and a warning. For absent Rovo, remove the bonus and keep the private manual workflow. If page access cannot work across sites, fix the connection before expanding features. Never substitute seeded answers for failed reads. Do not ship a mutable approval record without a verified stale-write safeguard.

## 8. Test strategy and buyer evidence

Use [evaluation.csv](evaluation.csv) to record actual outcomes. Run all P0 rows before submission. Run P1 rows for every included optional feature. Mark removed P1 items as omitted with a reason. Any incorrect approval, unauthorized disclosure, duplicate decision, unrecoverable setup failure or broken installation link blocks release.

- **Unit tests** cover parsing, canonicalization, negative and numeric changes, list order, stable serialization, duplicate IDs, state precedence and identical retries. Include examples unrelated to CSV exports.
- **Integration tests** use fixture adapters for 403, 404, 429, malformed bodies and lost responses. Run live permission and concurrency tests on two accounts or tabs in the installed site.
- **Performance goals** are p95 below three seconds for 50 warm on-demand checks, cold checks measured separately, and first useful result within ten minutes of installation using the guide. These are targets. Record errors alongside latency. Compare small and near-limit documents.
- **Usability trial** uses three delivery leads if available. Give each two comparable scenarios, alternating the starting method. Compare Jira history plus Confluence against SOWGuard. Start at issue open and stop when the reviewer names the change, identifies the correct clause and chooses a defensible next action. Cap at three minutes. Record correctness, time, missed qualifications and false alarms. Report counts, failures and sample size. If unavailable, label the result a synthetic walkthrough.
- **Buyer test** asks a delivery lead to reconstruct the last 20 consecutive requests without uploading private contracts. Count how many changed after review, in tracked fields, before commitment, and where action was still possible. Ask whether the lead would use an existing checkpoint and fund a pilot. Two actionable cases justify further testing, not a market-size claim.

**Economics.** Monthly contribution equals usable delivery cost avoided plus incremental fees collected net of delivery cost, less reviewer labor, onboarding, support and license cost. Do not count the same work twice. Illustratively, 100 reviews at two minutes each and $60/hour cost $200. Add $100 license and $60 setup amortization. Two interventions saving four redeployable hours each at $50/hour generate $400 against $360 cost. A small increase in false alarms can erase that $40 benefit. Verify actual instance pricing, frequency and redeployability before making a savings claim.

## 9. Demo and Devpost package

### Storyboard · target 3 minutes 20 seconds

| Time | On-screen action | Narration cue |
|---|---|---|
| 0:00–0:15 | Show an eight-hour ticket and the added sync requirement. | “The estimate stayed at eight hours. The client request changed.” |
| 0:15–0:45 | Open D-04 and E-02 in Confluence. Show the original Jira wording and approve it. | “The delivery lead recorded the exact request and the source version they reviewed.” |
| 0:45–1:20 | Edit the same issue live. Keep the estimate unchanged. Recheck. | “The issue now promises hourly Salesforce synchronization. Here are the new words and the original exclusion.” |
| 1:20–1:55 | Prepare a private change request. If available, ask Rovo for a clarification. | “The lead can ask what should be estimated. The client receives nothing automatically.” |
| 1:55–2:25 | Publish a revised E-02. Recheck before accepting a new revision. | “An edited page requires another look. The lead decides whether it represents an approved amendment.” |
| 2:25–2:50 | Show new revision, old decision metadata and a fresh unrelated edit or stale-tab rejection. | “This decision covers the reviewed inputs. Another edit reopens the question.” |
| 2:50–3:20 | Show scope limitations, measured trial if available and the short Forge data flow. | “We only check the selected fields and source. Comments and off-platform agreements require human review.” |

Use synthetic content. Record actual working UI with readable zoom and English captions. If no estimate field is available, say the issue stayed the same and omit the hours claim. If Rovo is cut, show the human draft preview. Avoid unsupported credentials, private URLs, unlicensed media and simulated integrations.

### Evidence for each judging criterion

| Criterion | What the entry should prove |
|---|---|
| Implementation | Real live reads, state transitions, source revisions and a safe conflict on a second submission |
| Design | One clear decision, readable exact diff, setup guidance and accessible denial or recovery states |
| Impact | Correct decisions and time compared with manual history lookup, with trial limitations |
| Innovation | A text change hidden by a stable estimate traced to the exact previously reviewed SOW clause |
| Presentation | A judge can reproduce the video using the guide and change the inputs independently |

### Draft copy to adapt only after testing

**Title** — SOWGuard | What changed after sign-off?

**Short pitch** — SOWGuard helps delivery leads spot changes to an approved Jira request before engineering starts. Compare the current wording with the original decision, check the relevant Confluence clause and record the next step privately.

**Technical explanation** — A Forge UI Kit panel reads authorized Jira and Confluence data. Versioned records retain the approved Jira wording and selected source references. A deterministic comparison highlights changes. The reviewer decides whether to clarify, request a change or accept the revision.

**Optional agent explanation** — The SOWGuard Review Assistant retrieves authorized evidence and drafts a clarification. It cannot approve work or contact the client. Include the live demonstrated prompt and relevant setup instructions.

## 10. Release and Marketplace decisions

- [ ] Confirm team eligibility, registration, applicable rights and the [official rules](https://codegeist2026.devpost.com/rules). Recheck the [submission page](https://codegeist2026.devpost.com/) for required fields.
- [ ] Run strict type checking, automated tests and `forge lint`. Deploy the tested revision with `forge deploy -e production`. Confirm production consent, permissions and storage schema.
- [ ] Use the [Forge distribution guide](https://developer.atlassian.com/platform/forge/distribute-your-apps/) to enable sharing. Verify the actual link on a second site. Keep the judge build unlicensed and out of Marketplace review through judging.
- [ ] Replace release placeholders in the judge guide and verify labels against the actual build. Include prerequisites, sample data, troubleshooting and limitations. Attach only the judge-facing version.
- [ ] Upload the public YouTube demo under five minutes. Check it signed out. Select Apps for Business Teams and only demonstrated bonus categories. Include the technology description and any required bonus write-up.
- [ ] Save Devpost confirmation, build identifier, production URL, test evidence and recording. Preserve judge access through 3 February 2027. Do not regenerate the installation link or make unapproved post-deadline changes.
- [ ] After judging, decide whether to pursue paid distribution. The selected required-app compatibility model supports [paid Marketplace listings](https://developer.atlassian.com/platform/forge/app-compatibility/). Validate agency demand and [billing fit](https://developer.atlassian.com/platform/forge/licensing-overview/) first.

**Before real customer deployment** complete a security and privacy review, historical-data purge and reassignment handling, retention and support documentation, privacy and terms URLs, error reporting controls, upgrade and uninstall tests, and a pilot with permission to use customer material. Verify [Runs on Atlassian eligibility](https://developer.atlassian.com/platform/forge/runs-on-atlassian/) separately before making a badge claim.
