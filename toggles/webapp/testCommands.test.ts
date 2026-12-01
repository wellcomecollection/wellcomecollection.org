import type { TogglesResp } from '.';
import { STAGE_CANARY, StoreEntry, TestsFile } from './betaTests';
import type { Environment } from './kvs';
import { CommandDeps, describeTests, runCommand } from './testCommands';

const NOW = '2026-01-02T00:00:00.000Z';

const readyFile = (): TestsFile => ({
  tests: [
    {
      id: 'testOne',
      title: 'Test one',
      description: 'A test',
      enrolment: 100,
      split: 50,
      paths: ['/works'],
      state: 'ready',
      running: null,
      decision: null,
      history: [{ at: '2026-01-01T00:00:00.000Z', change: 'added' }],
    },
  ],
});

function fakeDeps(file: TestsFile) {
  const state = {
    tests: { file, etag: '"1"' as string | undefined },
    toggles: {
      featureFlags: [],
      modes: [],
      tests: [{ id: 'testOne', title: 'Test one', paths: ['/works'] }],
    } as TogglesResp,
    stores: { prod: [], stage: [STAGE_CANARY] } as Record<
      Environment,
      StoreEntry[]
    >,
    writes: [] as string[],
    failStoreWrite: false,
  };
  const deps: CommandDeps = {
    getTests: async () => state.tests,
    putTests: async tests => {
      state.tests = { ...tests, etag: '"2"' };
      state.writes.push('tests.json');
    },
    getToggles: async () => state.toggles,
    putToggles: async toggles => {
      state.toggles = toggles;
      state.writes.push('toggles.json');
    },
    openStore: async env => ({
      read: async () => state.stores[env],
      write: async entries => {
        if (state.failStoreWrite) throw new Error('store unavailable');
        state.stores[env] = entries;
        state.writes.push(`${env} store`);
      },
    }),
    log: () => undefined,
  };
  return { state, deps };
}

describe('runCommand on prod', () => {
  it('records, lists and writes the store, in that order', async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);

    expect(state.writes).toEqual(['tests.json', 'prod store']);
    expect(state.tests.file.tests[0].state).toBe('running');
    expect(state.stores.prod).toEqual([
      {
        id: 'testOne',
        version: 1,
        enrolment: 100,
        split: 50,
        paths: ['/works'],
      },
    ]);
    expect(state.stores.stage).toEqual([STAGE_CANARY]);
  });

  it('repairs a failed store write when run again', async () => {
    const { state, deps } = fakeDeps(readyFile());
    state.failStoreWrite = true;
    await expect(
      runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW)
    ).rejects.toThrow('store unavailable');
    expect(state.stores.prod).toEqual([]);

    state.failStoreWrite = false;
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    expect(state.writes).toEqual(['tests.json', 'prod store']);
    expect(state.stores.prod).toHaveLength(1);
  });

  it('removes a finished test from toggles.json and the store', async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    await runCommand(
      deps,
      'prod',
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(state.toggles.tests).toEqual([]);
    expect(state.stores.prod).toEqual([]);
    expect(state.tests.file.tests[0].decision).toBe('drop');
  });
});

describe('runCommand on stage', () => {
  it('writes only the stage store, and keeps the canary', async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'stage', { command: 'start', id: 'testOne' }, NOW);

    expect(state.writes).toEqual(['stage store']);
    expect(state.stores.stage.map(e => e.id)).toEqual([
      'betaTestsCanary',
      'testOne',
    ]);
    expect(state.tests.file).toEqual(readyFile());

    await runCommand(
      deps,
      'stage',
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    expect(state.stores.stage).toEqual([STAGE_CANARY]);
  });

  it('puts the canary back if the stage store has lost it', async () => {
    const { state, deps } = fakeDeps(readyFile());
    state.stores.stage = [];
    await runCommand(deps, 'stage', { command: 'start', id: 'testOne' }, NOW);
    expect(state.stores.stage[0]).toEqual(STAGE_CANARY);
  });
});

describe('describeTests', () => {
  it('shows each test on prod and stage, and entries tests.json lacks', () => {
    const lines = describeTests(
      readyFile(),
      [],
      [
        STAGE_CANARY,
        {
          id: 'testOne',
          version: 1,
          enrolment: 5,
          split: 50,
          paths: ['/works'],
        },
        { id: 'stray', version: 1, enrolment: 5, split: 50, paths: ['/'] },
      ]
    );
    expect(lines).toEqual([
      'testOne: ready (planned 100% / 50%)\n' +
        '  prod:  off\n' +
        '  stage: v1, 5% enrolled, 50% of them in the variant',
      'In a store but not in tests.json: stray',
    ]);
  });
});
