import { makeInvoke } from '@forge/bridge';
import { SectionMessage, Text } from '@forge/react';
import { useEffect, useState } from 'react';
import type { ResolverDefinitions, ScaffoldSurface } from '../contracts';

const invoke = makeInvoke<ResolverDefinitions>();

export function ScaffoldStatus({ surface }: { surface: ScaffoldSurface }) {
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  useEffect(() => {
    let active = true;
    void invoke('getScaffoldStatus', { surface }).then(
      (result) => {
        if (active) setStatus(result.status === 'scaffold' ? 'ready' : 'unavailable');
      },
      () => {
        if (active) setStatus('unavailable');
      },
    );
    return () => {
      active = false;
    };
  }, [surface]);

  if (status === 'loading') return <Text>Loading SOWGuard…</Text>;
  if (status === 'unavailable') {
    return (
      <SectionMessage appearance="warning" title="SOWGuard is unavailable">
        <Text>Reopen SOWGuard to try again.</Text>
      </SectionMessage>
    );
  }
  return (
    <SectionMessage appearance="information" title="Setup required">
      <Text>
        {surface === 'settings'
          ? 'Connect Confluence to this Jira site in Atlassian Administration before configuring a scope source. Source configuration is unavailable in this build.'
          : 'Scope reviews are unavailable in this build. Your project administrator can open SOWGuard in Jira project settings.'}
      </Text>
    </SectionMessage>
  );
}
