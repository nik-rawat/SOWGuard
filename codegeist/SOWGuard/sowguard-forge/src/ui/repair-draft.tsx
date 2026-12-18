import { Button, Checkbox, Heading, Label, SectionMessage, Select, Stack, Text, TextArea, Textfield } from '@forge/react';
import { useEffect, useRef, useState } from 'react';
import type { AccessFailure, ResolverDefinitions } from '../contracts';
import type { RepairProposal } from '../repair-drafts';
import { useRepairRecovery } from './use-repair-recovery';
import { localTime } from './evidence';
import { FailureMessage, invoke, transportFailure, useRetryWait } from './shared';

type Draft = NonNullable<Extract<ReturnType<ResolverDefinitions['loadRepairDraft']>, { status: 'ok' }>['draft']>;
type PlannedOperation = Extract<ReturnType<ResolverDefinitions['previewRepairOperations']>, { status: 'ok' }>['operations'][number];
type ExecutionReceipt = NonNullable<Extract<ReturnType<ResolverDefinitions['readRepairReceipt']>, { status: 'ok' }>['receipt']>;
type Candidate = RepairProposal['candidates'][number];
const operations: Record<Candidate['operation'], string> = {
  'revise-criterion': 'Revise an acceptance criterion',
  'create-qa-follow-up': 'Create a QA follow-up',
  'link-existing-work': 'Link existing work',
};
const integer = (value: string) => /^\d+$/.test(value) ? Number(value) : NaN;

function PlannedRepairs({ items }: { items: PlannedOperation[] }) {
  return (
    <Stack space="space.100">
      <Heading as="h4" size="small">Operations in the capacity plan</Heading>
      {items.map(item => (
        <Stack key={item.id} space="space.050">
          <Text>{item.id} · {operations[item.operation]} · {item.issueKey}</Text>
          <Text>{item.wording}</Text>
          <Text>Clauses {item.clauseIds.join(', ')} · {item.minutes} min</Text>
        </Stack>
      ))}
    </Stack>
  );
}

export function RepairDraftPanel({ issueId, disabled, autoPrepare = false }: {
  issueId: string; disabled: boolean; autoPrepare?: boolean;
}) {
  const [draft, setDraft] = useState<Draft>();
  const [plan, setPlan] = useState<RepairProposal>();
  const [preview, setPreview] = useState<PlannedOperation[]>();
  const [receipt, setReceipt] = useState<ExecutionReceipt>();
  const [busy, setBusy] = useState(false);
  useRepairRecovery(issueId, receipt, disabled || busy, setReceipt);
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState<AccessFailure>();
  const pending = useRef(false);
  const waiting = useRetryWait(failure);

  useEffect(() => {
    if (!autoPrepare) return;
    const controller = { active: true };
    pending.current = true;
    setBusy(true);
    void (async () => {
      const execution = await invoke('readRepairReceipt', { issueId });
      if (!controller.active) return;
      if (execution.status === 'ok' && execution.receipt) {
        setReceipt(execution.receipt);
        return;
      }
      if (execution.status !== 'ok') {
        setFailure(execution);
        return;
      }
      const result = await invoke('loadRepairDraft', { issueId, prepare: true });
      if (!controller.active) return;
      if (result.status !== 'ok') {
        setFailure(result);
        return;
      }
      setDraft(result.draft ?? undefined);
      setPlan(result.draft?.proposal);
      if (!result.draft || result.draft.evaluation.outcome === 'required-shortfall') return;
      const operations = await invoke('previewRepairOperations', { issueId, token: result.draft.token });
      if (!controller.active) return;
      if (operations.status === 'ok') setPreview(operations.operations);
      else setFailure(operations);
    })().catch(() => {
      if (controller.active) setFailure(transportFailure);
    }).finally(() => {
      if (!controller.active) return;
      pending.current = false;
      setBusy(false);
    });
    return () => {
      controller.active = false;
      pending.current = false;
    };
  }, [issueId, autoPrepare]);

  useEffect(() => {
    if (!draft) return;
    const timer = setTimeout(() => {
      setDraft(undefined);
      setPlan(undefined);
      setPreview(undefined);
      setNotice('The draft expired. Stage a fresh draft in Rovo.');
    }, Math.max(0, draft.expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [draft]);

  async function review(request?: 'preview' | 'apply' | 'recover' | { token: string; proposal: RepairProposal }) {
    if (pending.current || disabled || waiting) return;
    if ((request === 'preview' || request === 'apply') && (!draft || draft.proposal !== plan)) return;
    if (request === 'apply' && !preview) return;
    pending.current = true;
    setBusy(true);
    setFailure(undefined);
    setNotice('');
    setPreview(undefined);
    try {
      if (request === 'recover' && receipt?.canRecoverQA) {
        const result = await invoke('recoverRepairLink', { issueId, token: receipt.token, confirmed: true });
        if (result.status === 'ok') {
          setReceipt(result.receipt);
          if (result.receipt.status === 'applying') setNotice('Jira verification is still pending. Check again shortly.');
        } else setFailure(result);
        return;
      }
      if (request === 'apply' && draft) {
        const result = await invoke('executeRepairOperations', { issueId, token: draft.token, confirmed: true });
        if (result.status === 'ok') {
          setReceipt(result.receipt);
          setDraft(undefined);
          setPlan(undefined);
        } else setFailure(result);
        return;
      }
      if (request === 'preview' && draft) {
        const result = await invoke('previewRepairOperations', { issueId, token: draft.token });
        if (result.status === 'ok') setPreview(result.operations);
        else {
          setFailure(result);
          setDraft(undefined);
          setPlan(undefined);
        }
        return;
      }
      const save = typeof request === 'object' ? request : undefined;
      if (!request) {
        const execution = await invoke('readRepairReceipt', { issueId });
        if (execution.status !== 'ok') {
          setFailure(execution);
          return;
        }
        setReceipt(execution.receipt ?? undefined);
        if (execution.receipt) {
          setDraft(undefined);
          setPlan(undefined);
          return;
        }
      }
      const result = save ? await invoke('saveRepairDraft', { issueId, ...save })
        : await invoke('loadRepairDraft', { issueId });
      if (result.status !== 'ok') {
        setFailure(result);
        if (save && result.status === 'invalid-input') return;
        setDraft(undefined);
        setPlan(undefined);
      } else {
        setDraft(result.draft ?? undefined);
        setPlan(result.draft?.proposal);
        if (!result.draft) setNotice('No active repair draft. Ask Rovo to stage one.');
        else if (save) setNotice('Draft revalidated and saved.');
      }
    } catch {
      setFailure(transportFailure);
      setDraft(undefined);
      setPlan(undefined);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function edit(id: string, fields: Partial<Candidate>) {
    setPlan(value => value && ({
      ...value, candidates: value.candidates.map(item => item.id === id ? { ...item, ...fields } : item),
    }));
  }

  const inactive = busy || disabled || waiting;
  const evaluation = draft?.evaluation;
  const edited = draft?.proposal !== plan;
  return (
    <Stack space="space.100">
      <Heading as="h3" size="small">Private repair draft</Heading>
      <Button isDisabled={inactive} onClick={() => review()}>{receipt ? 'Refresh repair status' : 'Load repair draft'}</Button>
      {busy && <Text>Checking scope and repair status…</Text>}
      {receipt && <SectionMessage appearance={receipt.status === 'verified' ? 'success' : 'information'}>
        <Text>{receipt.status === 'verified' ? 'Jira verified the planned operations.'
          : 'Review the status of each Jira operation.'}</Text>
        {receipt.results.map(item => <Text key={item.id}>{item.id} · {item.status.replaceAll('-', ' ')}
          {item.issueKey && ` · ${item.issueKey}`}</Text>)}
        {receipt.canRecoverQA && <Button isDisabled={inactive} onClick={() => review('recover')}>
          Verify QA issue and complete its link
        </Button>}
      </SectionMessage>}
      {notice && <Text>{notice}</Text>}
      {failure && <FailureMessage failure={failure} waiting={waiting} />}
      {failure?.status === 'conflict' && <Text>{receipt
        ? 'Recovery needs the original review and matching Jira and Confluence evidence.'
        : 'Load the latest draft. If it has expired or the evidence changed, stage a fresh draft in Rovo.'}</Text>}
      {draft && plan && !disabled && !receipt && (
        <>
          <Text>Source v{draft.version} · Expires {localTime(new Date(draft.expiresAt).toISOString())}</Text>
          {draft.partial && <Text>Some directly linked issues could not be assessed.</Text>}
          <Label labelFor="repair-capacity">Available minutes (blank if unknown)</Label>
          <Textfield id="repair-capacity" type="number" isDisabled={inactive}
            value={plan.availableMinutes === null || Number.isNaN(plan.availableMinutes) ? '' : String(plan.availableMinutes)}
            onChange={event => setPlan(value => value && ({ ...value, availableMinutes: event.target.value === '' ? null : integer(event.target.value) }))} />
          {plan.candidates.map(item => {
            const field = `repair-${item.id}`;
            const targets = draft.targets.filter(target => item.operation === 'revise-criterion' ? !target.done : target.kind === 'linked')
              .map(target => ({ label: target.key, value: target.evidenceId }));
            const clauses = draft.clauses.map(clause => ({ label: `${clause.id}${clause.changed ? ' · changed' : ''}`, value: clause.id }));
            const operationOptions = Object.entries(operations).map(([value, label]) => ({ value, label }));
            const dependencies = plan.candidates.filter(other => other.id !== item.id)
              .map(other => ({ label: other.id, value: other.id }));
            return (
              <Stack key={item.id} space="space.050">
                <Heading as="h4" size="small">{item.id}</Heading>
                <Label labelFor={field + '-op'}>Proposed operation</Label>
                <Select inputId={field + '-op'} isDisabled={inactive} options={operationOptions}
                  value={operationOptions.find(option => option.value === item.operation)}
                  onChange={option => option && edit(item.id, { operation: option.value as Candidate['operation'], targetEvidenceId: undefined })} />
                {item.operation !== 'create-qa-follow-up' && (
                  <>
                    <Label labelFor={field + '-target'}>Jira evidence</Label>
                    <Select inputId={field + '-target'} isDisabled={inactive} options={targets}
                      value={targets.find(option => option.value === item.targetEvidenceId) ?? null}
                      onChange={option => edit(item.id, { targetEvidenceId: option?.value })} />
                  </>
                )}
                <Label labelFor={field + '-clauses'}>Selected clauses</Label>
                <Select inputId={field + '-clauses'} isMulti isDisabled={inactive} options={clauses}
                  value={clauses.filter(option => item.clauseIds.includes(option.value))}
                  onChange={(options: { value: string }[]) => edit(item.id, { clauseIds: options.map(option => option.value) })} />
                <Label labelFor={field + '-wording'}>Proposed wording</Label>
                <TextArea id={field + '-wording'} isDisabled={inactive} value={item.wording}
                  onChange={event => edit(item.id, { wording: event.target.value })} />
                <Checkbox label="Required work" isChecked={item.required} isDisabled={inactive}
                  onChange={event => edit(item.id, { required: event.target.checked,
                    priority: event.target.checked ? 0 : item.priority })} />
                <Label labelFor={field + '-minutes'}>Estimated minutes (blank if unknown)</Label>
                <Textfield id={field + '-minutes'} type="number" isDisabled={inactive}
                  value={item.minutes === null || Number.isNaN(item.minutes) ? '' : String(item.minutes)}
                  onChange={event => edit(item.id, { minutes: event.target.value === '' ? null : integer(event.target.value) })} />
                {!item.required && (
                  <>
                    <Label labelFor={field + '-priority'}>Optional priority (lowest first)</Label>
                    <Textfield id={field + '-priority'} type="number" isDisabled={inactive}
                      value={Number.isNaN(item.priority) ? '' : String(item.priority)}
                      onChange={event => edit(item.id, { priority: integer(event.target.value) })} />
                  </>
                )}
                {dependencies.length > 0 && (
                  <>
                    <Label labelFor={field + '-dependencies'}>Depends on</Label>
                    <Select inputId={field + '-dependencies'} isMulti isDisabled={inactive} options={dependencies}
                      value={dependencies.filter(option => item.dependsOn.includes(option.value))}
                      onChange={(options: { value: string }[]) => edit(item.id, { dependsOn: options.map(option => option.value) })} />
                  </>
                )}
              </Stack>
            );
          })}
          {edited ? <Text>Save to revalidate your changes against current evidence.</Text>
            : evaluation?.outcome === 'required-fits' ? (
              <>
                <Text>{evaluation.requiredMinutes} required minutes · {evaluation.totalMinutes} planned minutes.
                  {evaluation.deferred.length > 0 && ` Deferred: ${evaluation.deferred.join(', ')}.`}</Text>
              </>
            ) : evaluation?.outcome === 'required-shortfall' ? <Text>Required work exceeds capacity by {evaluation.shortfallMinutes} minutes.</Text>
              : <Text>Capacity unverified. Confirmation applies only required work and its dependencies.</Text>}
          {!edited && evaluation?.outcome !== 'required-shortfall' && (
            preview ? <>
              <PlannedRepairs items={preview} />
              <Button appearance="primary" isDisabled={inactive} onClick={() => review('apply')}>
                {evaluation?.outcome === 'capacity-unverified' ? 'Confirm required work with capacity unverified' : 'Confirm and apply Jira changes'}
              </Button>
            </> : <Button isDisabled={inactive} onClick={() => review('preview')}>Preview planned operations</Button>
          )}
          <SectionMessage appearance="information">
            <Text>Saving records an internal SOWGuard draft for review.</Text>
          </SectionMessage>
          <Button isDisabled={inactive || !edited} onClick={() => {
            if (Number.isNaN(plan.availableMinutes) ||
                plan.candidates.some(item => Number.isNaN(item.minutes) || Number.isNaN(item.priority))) {
              setFailure({ status: 'invalid-input', message: 'Use whole numbers for capacity, estimates and priority.' });
              return;
            }
            return review({ token: draft.token, proposal: plan });
          }}>Revalidate and save draft</Button>
        </>
      )}
    </Stack>
  );
}
