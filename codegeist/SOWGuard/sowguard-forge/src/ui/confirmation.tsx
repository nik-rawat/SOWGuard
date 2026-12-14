import {
  Button, Checkbox, Heading, Label, Modal, ModalBody, ModalFooter, ModalHeader, ModalTitle, RadioGroup, Stack, Text, TextArea,
} from '@forge/react';
import { useState } from 'react';
import type { Confirmation, Intent, Purge } from '../decisions';
import { actionLabels, JiraWording, reasonLabels, SourceLink, type DecisionPreview } from './evidence';

export type DecisionDialog = { kind: 'decision'; preview: DecisionPreview; proof: Confirmation };
export type PurgeDialog = { kind: 'purge'; proof: Purge };
export type Dialog = DecisionDialog | PurgeDialog;

function privateDraft({ preview, proof }: DecisionDialog) {
  const { comparison } = preview.inspection;
  const addition = comparison.status === 'Awaiting first review' ? '' : comparison.changes
    .filter(part => part.kind === 'added')
    .flatMap(part => part.lines.map(line => line.text))
    .filter(Boolean).join('\n');
  const clauses = proof.ids.join(', ');
  if (proof.action === 'clarify') {
    return `Could you clarify the intended work for ${preview.inspection.issueKey} against ${clauses}?`;
  }
  return `Proposed change for ${preview.inspection.issueKey}\n${addition || 'Describe the requested change.'}\n\nReviewed clauses: ${clauses}\nOpen question: What scope should the delivery lead verify?`;
}

export function DecisionReason({ action, value, onChange }: {
  action: 'exception' | 'clarify';
  value?: Intent['reason'];
  onChange: (reason: Intent['reason']) => void;
}) {
  const reasons = action === 'exception' ? ['internal-exception', 'approved-tradeoff'] as const : ['unclear', 'scope-gap'] as const;
  const labelId = `${action}-reason-label`;
  return (
    <Stack space="space.050">
      <Heading as="h4" size="xsmall" id={labelId}>{action === 'exception' ? 'Exception reason required' : 'Clarification reason required'}</Heading>
      <RadioGroup name={action} aria-labelledby={labelId} value={value ?? ''}
        options={reasons.map(reason => ({ label: reasonLabels[reason], value: reason }))}
        onChange={event => onChange(reasons.find(reason => reason === event.target.value))} />
    </Stack>
  );
}

export function ReviewDialog({ dialog, busy, onCancel, onConfirm }: {
  dialog: Dialog;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const pending = dialog.kind === 'decision' && ['clarify', 'change-request'].includes(dialog.proof.action);
  const [originalDraft] = useState(() => pending && dialog.kind === 'decision' ? privateDraft(dialog) : '');
  const [draft, setDraft] = useState(originalDraft);
  const [leaving, setLeaving] = useState(false);
  const [checked, setChecked] = useState(false);
  const title = dialog.kind === 'purge' ? 'Purge review' : actionLabels[dialog.proof.action];

  function cancel() {
    if (busy) return;
    if (draft !== originalDraft) setLeaving(true);
    else onCancel();
  }

  return (
    <Modal width="medium" onClose={cancel}>
      <ModalHeader><ModalTitle>{leaving ? 'Discard your draft edits?' : title}</ModalTitle></ModalHeader>
      <ModalBody>
        {busy ? <Text>Submitting and checking the latest inputs…</Text> : leaving ? (
          <Text>Your edited draft will be discarded when you leave this preview.</Text>
        ) : dialog.kind === 'purge' ? (
          <Stack space="space.100">
            <Text>This deletes the private snapshot and all SOWGuard decisions for this issue.</Text>
            <Checkbox label="Delete the issue’s SOWGuard review" isChecked={checked}
              onChange={event => setChecked(event.target.checked === true)} />
          </Stack>
        ) : (
          <Stack space="space.200">
            <Text>{dialog.preview.inspection.issueKey} · Current source v{dialog.preview.inspection.version}</Text>
            <SourceLink pageId={dialog.preview.inspection.pageId} />
            <JiraWording lines={dialog.preview.lines} />
            {dialog.proof.ids.map(id => (
              <Text key={id}>{id} · {dialog.preview.inspection.available.find(([clause]) => clause === id)?.[1]}</Text>
            ))}
            {dialog.proof.reason && <Text>Reason · {reasonLabels[dialog.proof.reason]}</Text>}
            {pending ? (
              <Stack space="space.100">
                <Label labelFor="private-review-draft">Private draft</Label>
                <Text>Draft edits are discarded on confirmation, reload, or leaving the preview. Only pending decision metadata is saved.</Text>
                <TextArea id="private-review-draft" value={draft} minimumRows={4}
                  onChange={event => setDraft(String(event.target.value ?? ''))} />
              </Stack>
            ) : <Text>Internal approval retains the reviewed Jira wording for comparison.</Text>}
            <Checkbox label={pending ? 'Record this pending decision' : 'I verified the Jira wording and current source for this internal decision'}
              isChecked={checked} onChange={event => setChecked(event.target.checked === true)} />
          </Stack>
        )}
      </ModalBody>
      <ModalFooter>
        {leaving ? (
          <>
            <Button onClick={onCancel}>Discard draft edits</Button>
            <Button appearance="primary" onClick={() => setLeaving(false)}>Keep editing</Button>
          </>
        ) : (
          <>
            <Button isDisabled={busy} onClick={cancel}>Cancel</Button>
            <Button appearance={dialog.kind === 'purge' ? 'danger' : 'primary'} isDisabled={busy || !checked}
              onClick={() => { if (checked && !busy) onConfirm(); }}>{dialog.kind === 'purge' ? 'Confirm purge' : 'Confirm decision'}</Button>
          </>
        )}
      </ModalFooter>
    </Modal>
  );
}
