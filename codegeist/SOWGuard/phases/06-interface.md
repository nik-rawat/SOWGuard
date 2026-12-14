# 06 · Build the reviewer experience

Role `sg_06_interface` · `gpt-6.2-sol` · medium\
Read [PLAN.md](../PLAN.md) sections 2, 3, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [03](./03-integration.md) · [04](./04-comparison.md) · [05](./05-decisions.md)

## Sub-phases

- [x] 06.1 Implement settings preview, reviewer designation, clause selection, first approval and reset controls using existing typed contracts.
- [x] 06.2 Render readable diffs with text labels, current and prior evidence, coverage limits, check time, pending actions and history.
- [x] 06.3 Wire private drafts, exception reason, confirmation, disabled submit, server conflicts, source refresh and unavailable states.
- [x] 06.4 Exercise keyboard navigation, narrow width, long content and edit/reload. Run UI tests and rehearse the core judge steps against fixtures.

## Exit test

Demonstrate the issue flow from first approval through new revision, including a blocked confirmation. Record SG07–SG23 and SG34 evidence as applicable.

## Last-minute review

- [x] No implied customer approval, retained draft text, silent omission or inaccessible color-only status.

## Verification · attempt c41ca42781

The fixture tests mount the settings page and issue panel with React and simulated Forge host controls. Bridge calls exercise the app's resolver against synthetic Jira and Confluence responses and in-memory storage using the installed Forge SDK's transaction serialization. Test paths below are relative to SOWGuard.

| Scenarios | Fixture result | Evidence |
| --- | --- | --- |
| Settings and reset | Preview identified three clause IDs and source v1. Save required reviewer designation and editing the input invalidated the preview. Confirmed purge removed review storage and returned the panel to first review. | [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG07, SG08 | Selected D-04 and E-02, reviewed the wording, confirmed, and reopened revision 1 with reviewer, timestamp and source v1. The unchanged-estimate sync edit showed the exact new line with an Added label. | [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG09–SG15 | Fixture runs covered deletion and negation, the hour-to-15-minutes change, repeated spaces and status, paraphrase, comment-only coverage, list position and link destination, unsupported embedded input and size limits. The panel exposed the excluded comments, structural labels and complete 11,005-character line. Unsupported inputs cleared decision controls. | [Comparison tests](../sowguard-forge/tests/comparison.test.ts), [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG16–SG19 | Recheck showed prior and current E-02 wording for v1 and v2. A surrounding-only edit showed Check source revision. Missing E-02 required an explicit replacement and preserved the baseline. A failed history read hid the old quote and required review of the current source. | [Comparison tests](../sowguard-forge/tests/comparison.test.ts), [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG20–SG21 | Edited a private change-request draft and exercised its discard prompt. Confirmation transmitted only signed decision fields. Reopening retained pending metadata and revision 1. Clarification stayed pending and showed Outdated after reverting Jira wording. | [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG22 and blocked confirmation | With source v2 and Jira revised, opened Accept revision, changed Jira before confirming and observed Preview no longer valid. Revision 1 remained stored and private evidence was cleared. Rechecking, previewing and confirming the latest inputs produced revision 2 with recent history and Reviewed inputs unchanged on reopening. | [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG23 | Exception preview required a reason code and confirmation required an explicit checkbox. The resolver rejected a missing reason and recorded the confirmed internal-exception reason. | [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |
| SG34 | Local component checks covered complete long text in the single-column component tree, with labeled controls, disabled confirmation and text statuses. The browser access host was unavailable and native Chrome access was denied. Keyboard-only navigation, focus restoration and narrow-width rendering in Jira remain unverified. | [Panel](../sowguard-forge/src/ui/panel.tsx), [Confirmation](../sowguard-forge/src/ui/confirmation.tsx), [Evidence rendering](../sowguard-forge/src/ui/evidence.tsx), [Decision and UI tests](../sowguard-forge/tests/decisions.test.ts) |

- `npm test` passed all 59 tests, including six UI scenarios. `npm run typecheck`, `npm run build` and `git diff --check` passed.
- Fixture tests also verified that duplicate activation dispatched one confirmation, a lost response recovered from request history, and throttling cleared evidence and disabled recheck for the reported wait.
- Review verified that approvals are labeled internal, drafts are local to the preview, unsupported inputs block review, and status and diff labels carry meaning in text. Edited drafts prompt on in-panel cancellation and warn in advance about discard on reload.
- `forge lint` stopped because the manifest lacks a registered app ID. The installed Node version is 26 and this Forge CLI lists Node 22 and 24 as supported. Live Jira and Confluence results are pending, so [evaluation.csv](../evaluation.csv) has no new live Pass or Fail results from this attempt.

## Parent follow-up for 06.4

After the first browser limitation, the parent exercised the actual panel.tsx, confirmation.tsx and evidence.tsx in an isolated Playwright headless Chromium session with a temporary React DOM stand-in for Forge host controls and synthetic asynchronous bridge responses. At both 320 and 420 px width, Tab and Space selected D-04 and E-02, Enter opened approval, and the confirmation remained disabled until keyboard acknowledgement. Tab and Enter confirmed revision 1. Recheck regained focus after the async result, with no horizontal overflow at the initial, preview or result states using 45 repetitions of a sentence. With an immediate mock response, focus stayed on the document body. This is a local interaction check, not evidence of the hosted renderer. The live SG34 row stays open for phase 10.

Retry instructions: review this local evidence and rerun component tests, typecheck and build. Finish the local phase against fixtures as specified in the exit test. Do not attempt further browser access. The release worker owns the live checks, including actual hosted focus, keyboard and narrow layout. Note any unresolved risk in Attention. Do not mark SG34 passed on the live evaluation sheet.

## Verification · attempt 59a1f081ce

- From `sowguard-forge/`, `npm test` passed all 59 tests across four files. The targeted UI run passed all six selected scenarios in [tests/decisions.test.ts](../sowguard-forge/tests/decisions.test.ts). `npm run typecheck`, `npm run build` and `git diff --check` passed.
- The fixture rehearsal selected D-04 and E-02, confirmed internal approval and reopened at revision 1. The panel showed the exact CRM sync addition with the estimate unchanged. The pending request persisted through reload while its edited draft stayed local. After a source revision and a Jira edit during preview, **Confirm decision** returned **Preview no longer valid** and revision 1 remained accepted. Recheck and a fresh confirmation yielded revision 2, recent history and **Reviewed inputs unchanged** after reopening. The rerun confirmed the SG07–SG23 fixture results above.
- For SG34, the parent browser evidence above covers keyboard approval and narrow layout with long content in the local stand-in. The component rerun also verified that all 11,005 characters of a long Jira line rendered and that confirmation required explicit acknowledgement. Focus returned to Recheck with a delayed mock response and stayed on the document body with an immediate response. Phase 10 still needs to verify keyboard flow, focus after responses and narrow layout in Jira. No live outcomes were observed, so [evaluation.csv](../evaluation.csv) received no Pass or Fail entries.

## Handoff

Evidence: sowguard-forge/tests/decisions.test.ts and tests/comparison.test.ts under sowguard-forge. All 59 tests passed, with revision 2 after a blocked stale confirmation and separate local SG34 keyboard evidence above.

Next: Parent and phase 10 run Forge lint with a registered ID on Node 22 or 24, rehearse SG07–SG23 live, and verify SG34 by keyboard at narrow width. Record observed Pass or Fail in evaluation.csv.

Attention: Focus stayed on the document body with an immediate mock response. Jira-hosted focus, keyboard and narrow layout remain unverified. Forge lint requires app registration.

State: complete
