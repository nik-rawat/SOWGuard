import { useEffect, useRef } from 'react';
import type { ResolverDefinitions } from '../contracts';
import { invoke } from './shared';

type Receipt = NonNullable<Extract<ReturnType<ResolverDefinitions['readRepairReceipt']>, { status: 'ok' }>['receipt']>;

export function useRepairRecovery(
  issueId: string, receipt: Receipt | undefined, paused: boolean,
  showReceipt: (receipt: Receipt) => void,
) {
  const attempted = useRef<string>();
  const token = receipt?.canRecoverQA ? receipt.token : undefined;
  const eligibleAt = receipt?.eligibleAt;
  useEffect(() => {
    if (!token || paused || attempted.current === token) return;
    let active = true;
    const timer = setTimeout(() => {
      attempted.current = token;
      void invoke('recoverRepairLink', { issueId, token, confirmed: true }).then(result => {
        if (active && result.status === 'ok') showReceipt(result.receipt);
      }).catch(() => {
        // The receipt remains visible when recovery cannot be verified.
      });
    }, Math.max(0, (eligibleAt ? Date.parse(eligibleAt) : 0) - Date.now()));
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [issueId, token, eligibleAt, paused, showReceipt]);
}
