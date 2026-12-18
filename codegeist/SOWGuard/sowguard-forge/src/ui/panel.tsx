import ForgeReconciler, {
  Button, Checkbox, Heading, ModalTransition, SectionMessage, Stack, Text, useProductContext,
} from '@forge/react';
import { rovo } from '@forge/bridge';
import { useEffect, useRef, useState } from 'react';
import type { AccessFailure } from '../contracts';
import type { Confirmation, Intent } from '../decisions';
import { DecisionReason, ReviewDialog, type Dialog } from './confirmation';
import { actionLabels, Coverage, localTime, ReviewedEvidence, SourceLink, type Inspection } from './evidence';
import { FailureMessage, invoke, transportFailure, useRetryWait } from './shared';
import { RepairDraftPanel } from './repair-draft';

export function ReviewPanel({ issueId }: { issueId: string }) {
  const [inspection, setInspection] = useState<Inspection>();
  const [ids, setIds] = useState<string[]>([]);
  const [clarifyReason, setClarifyReason] = useState<Intent['reason']>();
  const [exceptionReason, setExceptionReason] = useState<Intent['reason']>();
  const [dialog, setDialog] = useState<Dialog>();
  const [retry, setRetry] = useState<Confirmation>();
  const [failure, setFailure] = useState<AccessFailure>();
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(true);
  const [assistantStatus, setAssistantStatus] = useState<'opening' | 'unavailable'>();
  const locked = useRef(false);
  const waiting = useRetryWait(failure);

  function show(result: Inspection) {
    setInspection(result);
    setIds(result.ids.filter(id => result.available.some(([clause]) => clause === id)));
    setClarifyReason(undefined);
    setExceptionReason(undefined);
  }

  useEffect(() => {
    let active = true;
    locked.current = true;
    void invoke('inspectIssue', { issueId }).then(result => {
      if (!active) return;
      if (result.status === 'ok') show(result);
      else setFailure(result);
    }).catch(() => {
      if (active) setFailure(transportFailure);
    }).finally(() => {
      if (active) {
        locked.current = false;
        setBusy(false);
      }
    });
    return () => { active = false; };
  }, [issueId]);

  async function run(work: () => Promise<void>, unconfirmed?: Confirmation) {
    if (locked.current || waiting) return;
    locked.current = true;
    setBusy(true);
    setFailure(undefined);
    setNotice('');
    setInspection(undefined);
    setRetry(undefined);
    try {
      await work();
    } catch {
      setDialog(undefined);
      setRetry(unconfirmed);
      setFailure(transportFailure);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  async function check() {
    const result = await invoke('inspectIssue', { issueId });
    if (result.status !== 'ok') {
      setFailure(result);
      return;
    }
    show(result);
  }

  async function launchAssistant() {
    setAssistantStatus('opening');
    try {
      await rovo.open({
        type: 'forge', agentKey: 'sowguard-review-assistant', agentName: 'SOWGuard Review Assistant', prompt: issueId,
      });
      setAssistantStatus(undefined);
    } catch {
      setAssistantStatus('unavailable');
    }
  }

  const first = inspection?.comparison.status === 'Awaiting first review';
  const changed = inspection && inspection.comparison.status !== 'Awaiting first review'
    && (inspection.comparison.flags.jiraChanged || inspection.comparison.flags.clauseChanged
      || inspection.comparison.flags.sourceVersionChanged);
  const missing = inspection?.comparison.status !== 'Awaiting first review' && inspection?.comparison.flags.clauseMissing;
  const hasSelection = ids.length >= (missing ? inspection?.ids.length ?? 1 : 1);

  function preview(action: Intent['action']) {
    if (!inspection) return;
    const pending = action === 'change-request' || action === 'clarify';
    if (pending ? missing : !hasSelection) return;
    const reason = action === 'clarify' ? clarifyReason : action === 'exception' ? exceptionReason : undefined;
    if ((action === 'clarify' || action === 'exception') && !reason) return;
    const intent: Intent = {
      issueId, revision: inspection.revision, action, ids: pending ? inspection.ids : ids,
      ...(reason && { reason }),
    };
    void run(async () => {
      const result = await invoke('previewDecision', intent);
      if (result.status !== 'ok') {
        setFailure(result);
        return;
      }
      const { requestId, expires, token } = result;
      show(result.inspection);
      setDialog({ kind: 'decision', preview: result, proof: { ...intent, requestId, expires, token, confirmed: true } });
    });
  }

  async function save(proof: Confirmation) {
    const result = await invoke('commitDecision', proof);
    setDialog(undefined);
    if (result.status !== 'ok') {
      setFailure(result);
      if (result.status === 'unavailable' || result.status === 'throttled') setRetry(proof);
      return;
    }
    show(result.inspection);
    setNotice(result.decision.pending ? 'Pending decision recorded.' : `Accepted revision ${result.decision.approvedRevision} recorded.`);
  }

  function confirm() {
    if (!dialog) return;
    if (dialog.kind === 'decision') {
      void run(() => save(dialog.proof), dialog.proof);
      return;
    }
    void run(async () => {
      const result = await invoke('purgeReview', dialog.proof);
      setDialog(undefined);
      if (result.status !== 'ok') {
        setFailure(result);
        return;
      }
      setNotice('Review purged.');
      await check();
    });
  }

  function preparePurge() {
    void run(async () => {
      const result = await invoke('previewPurge', { issueId });
      if (result.status !== 'ok') {
        setFailure(result);
        return;
      }
      const { nonce, expires, revision, token } = result;
      setDialog({ kind: 'purge', proof: { issueId, nonce, expires, revision, token, confirmed: true } });
    });
  }

  function recover(proof: Confirmation) {
    void run(async () => {
      const result = await invoke('inspectIssue', { issueId });
      if (result.status !== 'ok') {
        setFailure(result);
        if (result.status === 'unavailable' || result.status === 'throttled') setRetry(proof);
        return;
      }
      const decision = result.recent.find(entry => entry.requestId === proof.requestId);
      if (decision) {
        show(result);
        setNotice(decision.pending ? 'Pending decision already recorded.' : `Accepted revision ${decision.approvedRevision} already recorded.`);
      } else if (result.revision === proof.revision && Date.now() < proof.expires) {
        await save(proof);
      } else {
        show(result);
        setNotice('The earlier confirmation could not be verified. Preview the latest inputs before deciding.');
      }
    }, proof);
  }

  return (
    <Stack space="space.200">
      <Heading as="h2" size="medium">SOWGuard{inspection && !busy ? ` · ${inspection.issueKey}` : ''}</Heading>
      <Button key={failure || notice ? 'result' : 'check'} autoFocus={!!(failure || notice) && !dialog}
        isDisabled={busy || waiting || !!dialog} onClick={() => run(check)}>Recheck</Button>
      {busy && !dialog && <Text>Checking the latest inputs…</Text>}
      {notice && <SectionMessage appearance="information"><Text>{notice}</Text></SectionMessage>}
      {failure && <FailureMessage failure={failure} waiting={waiting} />}
      {retry && <Button isDisabled={busy || waiting} onClick={() => recover(retry)}>Check previous confirmation</Button>}
      {inspection && !busy && (
        <>
          <Heading as="h3" size="small">{inspection.comparison.status}</Heading>
          <Text>Last checked {localTime(inspection.checkedAt)} · Current source v{inspection.version}</Text>
          <SourceLink pageId={inspection.pageId} />
          <Coverage comparison={inspection.comparison} />
          <ReviewedEvidence inspection={inspection} />
          {!first && (
            <Button isDisabled={!!dialog || assistantStatus === 'opening'} onClick={launchAssistant}>
              Open Rovo review
            </Button>
          )}
          {assistantStatus === 'unavailable' && <Text>Rovo is unavailable. You can continue reviewing here.</Text>}
          {!first && <RepairDraftPanel issueId={issueId} disabled={!!dialog} autoPrepare={!!changed} />}
          <Stack space="space.100">
            <Heading as="h3" size="small">{first ? 'Select clauses for first approval' : 'Confirm clause selection for a new revision'}</Heading>
            <Text>Select one to three clauses{missing ? ', including replacements for missing selections' : ''}. {ids.length} selected.</Text>
            {inspection.available.map(([id, wording]) => (
              <Stack key={id} space="space.025">
                <Checkbox label={id} isChecked={ids.includes(id)} isDisabled={!!dialog || (ids.length === 3 && !ids.includes(id))}
                  onChange={event => setIds(selected => event.target.checked ? [...selected, id] : selected.filter(value => value !== id))} />
                <Text>{wording}</Text>
              </Stack>
            ))}
            {first ? (
              <Button appearance="primary" isDisabled={!hasSelection || !!dialog} onClick={() => preview('approve')}>{actionLabels.approve}</Button>
            ) : (
              <>
                <Button appearance="primary" isDisabled={!hasSelection || !!dialog} onClick={() => preview('accept')}>{actionLabels.accept}</Button>
                <DecisionReason action="exception" value={exceptionReason} onChange={setExceptionReason} />
                <Button isDisabled={!hasSelection || !exceptionReason || !!dialog} onClick={() => preview('exception')}>{actionLabels.exception}</Button>
                <DecisionReason action="clarify" value={clarifyReason} onChange={setClarifyReason} />
                <Button isDisabled={!!missing || !clarifyReason || !!dialog} onClick={() => preview('clarify')}>{actionLabels.clarify}</Button>
                <Button isDisabled={!!missing || !!dialog} onClick={() => preview('change-request')}>{actionLabels['change-request']}</Button>
              </>
            )}
          </Stack>
        </>
      )}
      {!busy && !dialog && (!inspection || !first) && (
        <Button isDisabled={waiting} onClick={preparePurge}>Purge review</Button>
      )}
      <ModalTransition>
        {dialog && <ReviewDialog dialog={dialog} busy={busy} onConfirm={confirm} onCancel={() => {
          setDialog(undefined);
          if (dialog.kind === 'purge') void run(check);
        }} />}
      </ModalTransition>
    </Stack>
  );
}

function Panel() {
  const context = useProductContext();
  if (!context) return <Text>Loading SOWGuard…</Text>;
  const issueId = context.extension?.issue?.id;
  if (typeof issueId !== 'string' || !/^[1-9]\d{0,19}$/.test(issueId)) {
    return <SectionMessage appearance="warning" title="Issue context unavailable"><Text>Reopen SOWGuard from the Jira issue.</Text></SectionMessage>;
  }
  return <ReviewPanel key={issueId} issueId={issueId} />;
}

ForgeReconciler.render(<Panel />);
