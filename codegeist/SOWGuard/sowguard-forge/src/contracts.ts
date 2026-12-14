export type ScaffoldSurface = 'settings' | 'panel';

export type ScaffoldStatus =
  | { status: 'scaffold' }
  | { status: 'invalid-input' };

export type ResolverDefinitions = {
  previewSource: (input: { page: string }) => AccessResult<{ pageId: string; title: string; version: number; clauseIds: string[]; revision: number }>;
  saveConfig: (input: { page: string; version: number; revision: number; makeMeReviewer: true }) => AccessResult<{ revision: number }>;
  inspectIssue: (input: { issueId: string }) => AccessResult<{ issueId: string; version: number }>;
  getScaffoldStatus: (input: { surface: ScaffoldSurface }) => ScaffoldStatus;
};

export type AccessFailure = {
  status: 'invalid-input' | 'connection-required' | 'missing' | 'denied' |
    'throttled' | 'unavailable' | 'conflict' | 'purge-required';
  message: string;
  retryAfterSeconds?: number;
};
export type AccessResult<T> = AccessFailure | ({ status: 'ok' } & T);
