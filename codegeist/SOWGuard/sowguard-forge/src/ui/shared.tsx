import { makeInvoke } from '@forge/bridge';
import { SectionMessage, Text } from '@forge/react';
import { useEffect, useState } from 'react';
import type { AccessFailure, ResolverDefinitions } from '../contracts';

export const invoke = makeInvoke<ResolverDefinitions>();

export const transportFailure: AccessFailure = {
  status: 'unavailable',
  message: 'The request could not be completed. Recheck before trying again.',
};

export function useRetryWait(failure?: AccessFailure) {
  const delay = failure?.retryAfterSeconds ?? 0;
  const [ready, setReady] = useState<AccessFailure>();
  useEffect(() => {
    if (!failure || !delay) return;
    const timer = setTimeout(() => setReady(failure), delay * 1000);
    return () => clearTimeout(timer);
  }, [delay, failure]);
  return delay > 0 && ready !== failure;
}

export function FailureMessage({ failure, waiting }: { failure: AccessFailure; waiting: boolean }) {
  return (
    <SectionMessage appearance="warning" title={failure.status === 'conflict' ? 'Preview no longer valid' : 'Unable to verify'}>
      <Text>{failure.message}</Text>
      {waiting && <Text>Retry is available after {failure.retryAfterSeconds} seconds.</Text>}
    </SectionMessage>
  );
}
