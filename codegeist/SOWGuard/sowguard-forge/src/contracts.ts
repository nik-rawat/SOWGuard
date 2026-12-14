export type ScaffoldSurface = 'settings' | 'panel';

export type ScaffoldStatus =
  | { status: 'scaffold' }
  | { status: 'invalid-input' };

export type ResolverDefinitions = {
  getScaffoldStatus: (input: { surface: ScaffoldSurface }) => ScaffoldStatus;
};
