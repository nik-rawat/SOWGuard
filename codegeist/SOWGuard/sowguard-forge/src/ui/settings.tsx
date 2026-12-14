import ForgeReconciler, { Button, Checkbox, Heading, Label, SectionMessage, Stack, Text, Textfield, useProductContext } from '@forge/react';
import { useRef, useState } from 'react';
import type { AccessFailure, ResolverDefinitions } from '../contracts';
import { FailureMessage, invoke, transportFailure, useRetryWait } from './shared';

type Source = Extract<ReturnType<ResolverDefinitions['previewSource']>, { status: 'ok' }>;

export function Settings() {
  const context = useProductContext();
  const project = context?.extension?.project;
  const projectLabel = project?.name ?? project?.key;
  const [page, setPage] = useState('');
  const [preview, setPreview] = useState<Source>();
  const [designated, setDesignated] = useState(false);
  const [savedAt, setSavedAt] = useState<string>();
  const [failure, setFailure] = useState<AccessFailure>();
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const waiting = useRetryWait(failure);

  function edit(value: string) {
    if (locked.current) return;
    setPage(value);
    setPreview(undefined);
    setDesignated(false);
    setSavedAt(undefined);
    if (!waiting) setFailure(undefined);
  }

  async function submit(save: boolean) {
    if (locked.current || waiting || !page.trim() || (save && (!preview || !designated))) return;
    locked.current = true;
    setBusy(true);
    setFailure(undefined);
    setSavedAt(undefined);
    setPreview(undefined);
    setDesignated(false);
    try {
      if (save && preview) {
        const { pageId, version, revision } = preview;
        const result = await invoke('saveConfig', { page: pageId, version, revision, makeMeReviewer: true });
        if (result.status === 'ok') {
          setPreview({ ...preview, revision: result.revision });
          setSavedAt(new Date().toLocaleString());
        } else setFailure(result);
      } else {
        const result = await invoke('previewSource', { page: page.trim() });
        if (result.status === 'ok') setPreview(result);
        else setFailure(result);
      }
    } catch {
      setFailure(transportFailure);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <Stack space="space.200">
      <Heading as="h2" size="medium">{projectLabel ? `SOWGuard for ${projectLabel}` : 'SOWGuard project settings'}</Heading>
      <Text>Connect Confluence to SOWGuard on this Jira site. Publish one plain paragraph per clause, with a unique ID followed by a pipe.</Text>
      <Text>D-04 | A user may manually download customer records as a CSV file.</Text>
      <Text>E-02 | Automated synchronization with an external CRM is excluded.</Text>
      <Stack space="space.100">
        <Label labelFor="source-page">Published Confluence page URL or numeric page ID</Label>
        <Textfield id="source-page" maxLength={2048} value={page} isDisabled={busy}
          onChange={event => edit(String(event.target.value ?? ''))} />
        <Button isDisabled={busy || waiting || !page.trim()} onClick={() => submit(false)}>Preview source</Button>
      </Stack>
      {busy && <Text>Checking source…</Text>}
      {failure && <FailureMessage failure={failure} waiting={waiting} />}
      {preview && (
        <Stack space="space.100">
          <Heading as="h3" size="small">{preview.title}</Heading>
          <Text>Page version {preview.version} · Clauses {preview.clauseIds.join(', ')}</Text>
          {savedAt ? (
            <SectionMessage appearance="success" title="Source and reviewer saved">
              <Text>Last verified {savedAt}. Open SOWGuard on an editable Jira issue to start the review.</Text>
            </SectionMessage>
          ) : (
            <>
              <Checkbox label="Make me reviewer" isChecked={designated}
                onChange={event => setDesignated(event.target.checked === true)} />
              <Button appearance="primary" isDisabled={busy || !designated} onClick={() => submit(true)}>
                Save source and reviewer
              </Button>
            </>
          )}
        </Stack>
      )}
    </Stack>
  );
}

ForgeReconciler.render(<Settings />);
