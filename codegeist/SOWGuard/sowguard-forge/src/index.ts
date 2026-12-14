import { inspectIssue, previewDecision, commitDecision, previewPurge, purgeReview } from './decisions';
import { previewSource, saveConfig } from "./access";
import { makeResolver } from '@forge/resolver';
import { z } from 'zod';
import type { ResolverDefinitions } from './contracts';

const scaffoldRequest = z.strictObject({
  surface: z.enum(['settings', 'panel']),
});

export const handler = makeResolver<ResolverDefinitions>({
  previewSource: ({ context, payload }) => previewSource(context, payload),
  saveConfig: ({ context, payload }) => saveConfig(context, payload),
  inspectIssue: ({ context, payload }) => inspectIssue(context, payload),
  previewDecision: ({ context, payload }) => previewDecision(context, payload),
  commitDecision: ({ context, payload }) => commitDecision(context, payload),
  previewPurge: ({ context, payload }) => previewPurge(context, payload),
  purgeReview: ({ context, payload }) => purgeReview(context, payload),
  getScaffoldStatus({ payload }) {
    if (!scaffoldRequest.safeParse(payload).success) {
      return { status: 'invalid-input' };
    }
    return { status: 'scaffold' };
  },
});
