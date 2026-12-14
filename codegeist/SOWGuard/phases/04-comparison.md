# 04 · Build the comparison engine

Role `sg_04_comparison` · `gpt-6.3-astra` · medium\
Read [PLAN.md](../PLAN.md) sections 3, 5. Use the [evaluation matrix](../evaluation.csv) and [judge guide](../JUDGE-GUIDE.md) where relevant.\
Prior handoffs — [02](./02-scaffold.md) · [03](./03-integration.md)

## Sub-phases

- [x] 04.1 Implement structured Jira ADF and Confluence clause parsing. Reject duplicate IDs, unsupported content, oversized input and silent truncation.
- [x] 04.2 Normalize tracked content conservatively. Preserve numbers, negation, links, case and list structure. Version the canonical format and digest inputs.
- [x] 04.3 Produce additions, removals and independent source-version and selected-clause flags. Distinguish missing old content from inaccessible current content.
- [x] 04.4 Test equivalent phrasing, changed frequency, clauses moved or removed, and a second domain unrelated to CRM. Exercise SG06 and SG08–SG19 plus SG36.

## Exit test

Show exact changes for real input fixtures and no unsupported or incomplete document being reported unchanged. Record failing cases as blockers.

## Last-minute review

- [x] No automatic contract interpretation. A page edit outside the selected clause still needs review.

## Local verification

From sowguard-forge/ under Node 24.24.0, npm run typecheck, npm run build, npm test (35/35 in three files) and loading dist/comparison with Node passed. No failing comparison cases remain. Tests use synthetic Jira REST ADF and Confluence storage bodies from tests/fixtures/scope.ts and tests/comparison.test.ts. No tenant reads or live results. evaluation.csv stays open for site verification.

- 04.1 / SG06, SG15. src/documents.ts validates complete supported structures. tests/access.test.ts verifies both setup preview and save refuse duplicate E-02 without writing. Missing ADF, unknown marks, media, malformed or truncated XML, declarations, invalid entities, ambiguous IDs, excess counts, lengths and encoded size throw before comparison. Exact 12,000 tracked characters and 30 × 1,000 clause characters passed.
- 04.2 / SG11, SG13, SG14. src/comparison.ts hashes versioned ordered tuples with SHA-256. Status, comments and repeated ordinary spaces preserved the digest. Case-sensitive link destinations, order, nesting, numbering and hard breaks survived. Coverage exclusions are returned. Null description is explicitly empty, missing description fails.
- 04.3 / SG16–19. E-02 changed from “Automated synchronization with an external CRM is excluded.” to “Hourly outbound Salesforce synchronization is included. Bidirectional synchronization is excluded.” Jira and source flags coexisted. Moving paragraphs or adding unrelated prose at v2 with v1 available returned “Check source revision”. E-02 renamed to E-03 required an explicit replacement. Missing, malformed or mismatched history suppressed prior quotes and required review. Invalid current input failed closed. Pending blocked unchanged even on matching inputs.
- 04.4 / SG08–10, SG12, SG36. With the 8h estimate fixed, “Provide a manual CSV download.” stayed and “Synchronize customer records to Salesforce every hour.” was added. Frequency edit removed that exact addition and added “Synchronize customer records to Salesforce every 15 minutes.” Removing the manual line, inserting “Do not provide a manual CSV download.” and paraphrasing as “Allow manual downloading of a CSV file.” all required review. On page 40002 “Weekly report” was removed and “Daily report” added with R-8 still “Weekly report”. No contract or billing classification.

## Limitations

Only plain storage paragraphs with optional emphasis and local-id metadata are supported. Use simple Jira link href marks and at most eight list levels. Counts use UTF-16 units. The snapshot budget is 128 KiB of JSON. Check the complete persisted record separately. Render path, continuation and link metadata alongside text for structural edits. The engine expects validated product envelopes from authorizedInputs. The inspection resolver validates documents but has no persisted decision lookup yet.

Forge lint initially hit a CLI stack error. Retrying with isolated temporary HOME and analytics disabled under Node 24 stopped at missing app registration. Dynamic configuration was unavailable. This remains a phase 10 prerequisite.

## Handoff

Evidence: sowguard-forge/tests/comparison.test.ts and tests/access.test.ts under sowguard-forge. Local 35/35, typecheck and build passed. Exact fixture results above.

Next: Phase 05 call compare and snapshot after authorizedInputs, validate stored records, checkBytes on full writes and bind inputDigest. Phase 06 display every flag and structural edit.

Attention: Phase 10 register and rerun Forge lint, verify live ADF, storage and history, then record site results in evaluation.csv. No live verification here.

State: complete
