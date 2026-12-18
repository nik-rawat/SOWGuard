import type * as decisions from './decisions';
import type * as drafts from './repair-drafts';
import type { executeRepairOperations, readRepairReceipt, recoverRepairLink } from './repair-execution';
import type { previewRepairOperations } from './repair-preview';
type Result<K extends keyof typeof decisions> = Awaited<ReturnType<typeof decisions[K]>>;

export type ResolverDefinitions = {
  previewSource: (input: { page: string }) => AccessResult<{ pageId: string; title: string; version: number; clauseIds: string[]; revision: number }>;
  saveConfig: (input: { page: string; version: number; revision: number; makeMeReviewer: true }) => AccessResult<{ revision: number }>;
  inspectIssue: (input: { issueId: string }) => Result<'inspectIssue'>;
  previewDecision: (input: decisions.Intent) => Result<'previewDecision'>;
  commitDecision: (input: decisions.Confirmation) => Result<'commitDecision'>;
  previewPurge: (input: { issueId: string }) => Result<'previewPurge'>;
  purgeReview: (input: decisions.Purge) => Result<'purgeReview'>;
  loadRepairDraft: (input: { issueId: string; prepare?: true }) => Awaited<ReturnType<typeof drafts.loadRepairDraft>>;
  saveRepairDraft: (input: drafts.RepairEdit) => Awaited<ReturnType<typeof drafts.saveRepairDraft>>;
  executeRepairOperations: (input: { issueId: string; token: string; confirmed: true }) => Awaited<ReturnType<typeof executeRepairOperations>>;
  readRepairReceipt: (input: { issueId: string }) => Awaited<ReturnType<typeof readRepairReceipt>>;
  recoverRepairLink: (input: { issueId: string; token: string; confirmed: true }) => Awaited<ReturnType<typeof recoverRepairLink>>;
  previewRepairOperations: (input: { issueId: string; token: string }) => Awaited<ReturnType<typeof previewRepairOperations>>;
};

export type AccessFailure = {
  status: 'invalid-input' | 'connection-required' | 'missing' | 'denied' |
    'throttled' | 'unavailable' | 'conflict' | 'purge-required';
  message: string;
  retryAfterSeconds?: number;
};
export type AccessResult<T> = AccessFailure | ({ status: 'ok' } & T);
