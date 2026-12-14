import { Heading, Link, List, ListItem, Stack, Text } from '@forge/react';
import type { ResolverDefinitions } from '../contracts';
import type { Intent } from '../decisions';
import type { Line } from '../documents';

export type Inspection = Omit<Extract<Awaited<ReturnType<ResolverDefinitions['inspectIssue']>>, { status: 'ok' }>, 'status'>;
export type DecisionPreview = Extract<Awaited<ReturnType<ResolverDefinitions['previewDecision']>>, { status: 'ok' }>;

export const actionLabels = {
  approve: 'Approve current scope',
  accept: 'Accept revision',
  exception: 'Accept as exception',
  clarify: 'Ask for clarification',
  'change-request': 'Prepare change request',
} satisfies Record<Intent['action'], string>;

export const reasonLabels = {
  unclear: 'Unclear requirement',
  'scope-gap': 'Scope gap',
  'internal-exception': 'Internal exception',
  'approved-tradeoff': 'Verified trade-off',
} satisfies Record<NonNullable<Intent['reason']>, string>;

export const localTime = (iso: string) => new Date(iso).toLocaleString();

function Wording({ line, label }: { line: Line; label?: string }) {
  const position = line.path.map(part => {
    const [type, group, number] = part.split(':');
    return `${type === 'orderedList' ? 'Ordered' : 'Bullet'} list ${group}, item ${number}`;
  }).join(' / ');
  const field = line.field === 'summary' ? 'Summary' : 'Description';
  return (
    <Stack space="space.025">
      <Text weight="semibold">{[label, field, position, line.continuation && 'continued'].filter(Boolean).join(' · ')}</Text>
      {line.text.split('\n').map((text, index) => (
        <Text key={index}>{index ? '↵ ' : ''}{text.replace(/\t/g, '⇥') || '(blank line)'}</Text>
      ))}
      {/[\n\t]/.test(line.text) && <Text>↵ line break · ⇥ tab</Text>}
      {line.links.map(({ start, end, href }, index) => (
        <Text key={index}>Link destination for “{line.text.slice(start, end)}” · {href}</Text>
      ))}
    </Stack>
  );
}

export function JiraWording({ lines }: { lines: Line[] }) {
  return (
    <Stack space="space.100">
      {lines.map((line, index) => <Wording key={index} line={line} />)}
      {!lines.some(line => line.field === 'description' && line.text) && <Text>Description is empty.</Text>}
    </Stack>
  );
}

export function Coverage({ comparison }: { comparison: Inspection['comparison'] }) {
  return (
    <Stack space="space.050">
      <Text>Tracked Jira fields · {comparison.coverage.tracked.join(', ')}</Text>
      <Text>Excluded · {comparison.coverage.excluded.join(', ')}</Text>
      <Text>Checks run when this panel opens or you recheck.</Text>
    </Stack>
  );
}

export function ReviewedEvidence({ inspection }: { inspection: Inspection }) {
  const { comparison, approvedRevision, acceptedAt, approvedVersion, pendingOutdated, recent } = inspection;
  if (comparison.status === 'Awaiting first review') return <JiraWording lines={comparison.lines} />;

  const { flags, changes, clauses } = comparison;
  const reasons = [
    flags.jiraChanged && 'Jira wording changed.',
    flags.clauseChanged && 'Selected clause wording changed.',
    flags.clauseMissing && 'A selected clause is missing. Choose an explicit replacement.',
    flags.sourceVersionChanged && 'Source version changed. Check the latest page, including surrounding conditions.',
    flags.priorUnavailable && 'Prior Confluence wording is unavailable. Review the current source before confirming.',
    flags.pending && (pendingOutdated ? 'Pending decision is outdated. Recheck and resolve it explicitly.' : 'A decision is pending.'),
  ].filter((reason): reason is string => Boolean(reason));
  const counts = { added: 0, removed: 0 };
  for (const part of changes) {
    if (part.kind !== 'kept') counts[part.kind] += part.lines.length;
  }
  const labels = { added: '+ Added', removed: '− Removed', kept: 'Unchanged' };
  return (
    <Stack space="space.200">
      <Text>Accepted revision {approvedRevision} · Source v{approvedVersion} · {acceptedAt && localTime(acceptedAt)} · Reviewer {inspection.reviewer}</Text>
      {reasons.length > 0 && <List type="unordered">{reasons.map(reason => <ListItem key={reason}>{reason}</ListItem>)}</List>}
      <Stack space="space.100">
        <Heading as="h3" size="small">Jira wording</Heading>
        <Text>{counts.added} added · {counts.removed} removed</Text>
        {changes.map((part, index) => (
          <Stack key={index} space="space.100">
            {part.lines.map((line, lineIndex) => <Wording key={lineIndex} line={line} label={labels[part.kind]} />)}
          </Stack>
        ))}
      </Stack>
      <Stack space="space.100">
        <Heading as="h3" size="small">Reviewed clauses</Heading>
        {clauses.map(clause => (
          <Stack key={clause.id} space="space.050">
            <Text weight="semibold">{clause.id}{clause.changed ? ' · Changed' : ''}</Text>
            <Text>{clause.missing ? 'Missing from current source' : `Current · ${clause.text}`}</Text>
            {clause.previous !== undefined && <Text>Prior · {clause.previous}</Text>}
          </Stack>
        ))}
      </Stack>
      {recent[0]?.pending && (
        <Text>Pending · {actionLabels[recent[0].action]}{pendingOutdated ? ' · Outdated' : ''} · Accepted revision {approvedRevision} remains in effect.</Text>
      )}
      <Stack space="space.100">
        <Heading as="h3" size="small">Recent decisions</Heading>
        <Text>Up to 10 decisions · Review expires {inspection.expiresAt && localTime(inspection.expiresAt)}</Text>
        {recent.map(entry => (
          <Text key={entry.requestId}>
            {actionLabels[entry.action]} · {entry.pending ? 'Recorded as pending' : `Accepted revision ${entry.approvedRevision}`}
            {' · Source v'}{entry.version} · {localTime(entry.at)} · Reviewer {entry.reviewer}
            {entry.reason && ` · ${reasonLabels[entry.reason]}`}
          </Text>
        ))}
      </Stack>
    </Stack>
  );
}

export function SourceLink({ pageId }: { pageId: string }) {
  return <Text><Link href={`/wiki/pages/viewpage.action?pageId=${encodeURIComponent(pageId)}`} openNewTab>Open source in Confluence</Link></Text>;
}
