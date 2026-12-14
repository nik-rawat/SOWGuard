import { inspectIssue, previewSource, saveConfig } from "./access";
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
  getScaffoldStatus({ payload }) {
    if (!scaffoldRequest.safeParse(payload).success) {
      return { status: 'invalid-input' };
    }
    return { status: 'scaffold' };
  },
});
