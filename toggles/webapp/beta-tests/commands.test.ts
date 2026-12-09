import type { TogglesResp } from '@weco/toggles';
import type { Environment } from '@weco/toggles/kvs';

import { CommandDeps, describeTests, runCommand } from './commands';
import { TestsFile } from './definitions';
import { NOW } from './fixtures';
import { STAGE_CANARY, StoreEntry } from './store';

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
      tests: [
        { id: 'testOne', title: 'Test one', paths: ['/works'], state: 'ready' },
      ],
    } as TogglesResp,
    stores: { prod: [], stage: [STAGE_CANARY] } as Record<
      Environment,
      StoreEntry[]
    >,
    writes: [] as string[],
    etags: [] as string[],
    invalidations: 0,
    togglesInvalidations: 0,
    storeVersions: { prod: 0, stage: 0 } as Record<Environment, number>,
    failStoreWrite: false,
  };
  const deps: CommandDeps = {
    getTests: async () => state.tests,
    putTests: async tests => {
      state.tests = { ...tests, etag: '"2"' };
      state.writes.push('tests.json');
    },
    invalidateTests: async () => {
      state.invalidations += 1;
    },
    getToggles: async () => ({ toggles: state.toggles, etag: '"t"' }),
    putToggles: async (toggles, etag) => {
      state.etags.push(`toggles ${etag}`);
      state.toggles = toggles;
      state.writes.push('toggles.json');
    },
    invalidateToggles: async () => {
      state.togglesInvalidations += 1;
    },
    openStore: async env => ({
      read: async () => ({
        entries: state.stores[env],
        etag: `"${state.storeVersions[env]}"`,
      }),
      // Like the store, refuses a write that names an old ETag
      write: async (entries, etag) => {
        if (state.failStoreWrite) throw new Error('store unavailable');
        if (etag !== `"${state.storeVersions[env]}"`) {
          throw new Error('The store has changed since it was read');
        }
        state.storeVersions[env] += 1;
        state.etags.push(`${env} store ${etag}`);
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

    expect(state.writes).toEqual(['tests.json', 'toggles.json', 'prod store']);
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

  it('invalidates tests.json on every run, so a repeat retries one that failed', async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    expect(state.invalidations).toBe(2);
  });

  it('invalidates toggles.json on every run, so a repeat retries one that failed', async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    expect(state.togglesInvalidations).toBe(2);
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
    expect(state.writes).toEqual(['tests.json', 'toggles.json', 'prod store']);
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

    // Each write names the ETag from its own read
    expect(state.etags).toEqual([
      'toggles "t"',
      'prod store "0"',
      'toggles "t"',
      'prod store "1"',
    ]);
    expect(state.tests.file.tests[0].decision).toBe('drop');
  });
});

describe('runCommand on prod with another command at the same time', () => {
  it('fails rather than put back a store value from an older tests.json', async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);

    // Another command writes the store after this one has read it
    const putTests = deps.putTests;
    deps.putTests = async tests => {
      await putTests(tests);
      state.storeVersions.prod += 1;
    };
    await expect(
      runCommand(
        deps,
        'prod',
        { command: 'change', id: 'testOne', enrolment: 50, reason: 'Slow' },
        NOW
      )
    ).rejects.toThrow('changed since it was read');
  });

  it('checks the variant again when a start is repeated', async () => {
    const file = readyFile();
    Object.assign(file.tests[0], { flag: 'somePhases', value: 'phase2' });
    const { state, deps } = fakeDeps(file);
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);

    // The public phase reached the variant before the start was repeated
    state.toggles.phasedFlags = [
      {
        id: 'somePhases',
        title: 'Some phases',
        description: '',
        type: 'experimental',
        phases: [
          { id: 'phase1', label: 'Phase 1', description: '' },
          { id: 'phase2', label: 'Phase 2', description: '' },
        ],
        defaultPhase: 'phase2',
      },
    ];
    await expect(
      runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW)
    ).rejects.toThrow(/no newer/);
  });

  it("doesn't bring back a test another command finished after this one read tests.json", async () => {
    const { state, deps } = fakeDeps(readyFile());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    const finish = { ...deps };

    // A repeat start reads tests.json, then a finish runs to the end
    deps.getTests = async () => {
      const stale = await finish.getTests();
      await runCommand(
        finish,
        'prod',
        { command: 'finish', id: 'testOne', decision: 'drop' },
        NOW
      );
      return stale;
    };
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    expect(state.tests.file.tests[0].state).toBe('finished');
    expect(state.toggles.tests).toEqual([]);
    expect(state.stores.prod).toEqual([]);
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
      ],
      new Date(NOW)
    );
    expect(lines).toEqual([
      'testOne: ready (planned 100% / 50%)\n' +
        '  prod:  off\n' +
        '  stage: v1, 5% enrolled, 50% of them in the variant',
      'In a store but not in tests.json: stray',
    ]);
  });
});

describe('runCommand checks the variant', () => {
  it('refuses to start a test whose phase is already public', async () => {
    const file = readyFile();
    Object.assign(file.tests[0], { flag: 'somePhases', value: 'phase1' });
    const { state, deps } = fakeDeps(file);
    state.toggles.phasedFlags = [
      {
        id: 'somePhases',
        title: 'Some phases',
        description: '',
        type: 'experimental',
        phases: [{ id: 'phase1', label: 'Phase 1', description: '' }],
        defaultPhase: 'phase1',
      },
    ];
    for (const env of ['prod', 'stage'] as const) {
      await expect(
        runCommand(deps, env, { command: 'start', id: 'testOne' }, NOW)
      ).rejects.toThrow(/no newer/);
    }
    expect(state.writes).toEqual([]);
  });
});

describe('runCommand checks the flag is free', () => {
  // testOne and testTwo both vary somePhases
  const twoOnOneFlag = (): TestsFile => {
    const file = readyFile();
    Object.assign(file.tests[0], { flag: 'somePhases', value: 'phase2' });
    file.tests.push({
      ...file.tests[0],
      id: 'testTwo',
      title: 'Test two',
    });
    return file;
  };

  it('refuses to start a second test on a flag on prod', async () => {
    const { state, deps } = fakeDeps(twoOnOneFlag());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    const writes = [...state.writes];
    await expect(
      runCommand(deps, 'prod', { command: 'start', id: 'testTwo' }, NOW)
    ).rejects.toThrow(
      /somePhases already has a running beta test on prod, testOne/
    );
    expect(state.writes).toEqual(writes);
  });

  it('refuses to start a second test on a flag on stage', async () => {
    const { state, deps } = fakeDeps(twoOnOneFlag());
    await runCommand(deps, 'stage', { command: 'start', id: 'testOne' }, NOW);
    await expect(
      runCommand(deps, 'stage', { command: 'start', id: 'testTwo' }, NOW)
    ).rejects.toThrow(
      /somePhases already has a running beta test on stage, testOne/
    );
    expect(state.stores.stage.map(e => e.id)).toEqual([
      'betaTestsCanary',
      'testOne',
    ]);
  });

  it('lets the next test start once the running one has finished', async () => {
    const { deps } = fakeDeps(twoOnOneFlag());

    // Stage first, as a test finished on prod can't start again anywhere
    for (const env of ['stage', 'prod'] as const) {
      await runCommand(deps, env, { command: 'start', id: 'testOne' }, NOW);
      await runCommand(
        deps,
        env,
        { command: 'finish', id: 'testOne', decision: 'drop' },
        NOW
      );
      await expect(
        runCommand(deps, env, { command: 'start', id: 'testTwo' }, NOW)
      ).resolves.toBeUndefined();
    }
  });

  it('says a finished test has finished, not that its flag is taken', async () => {
    const { deps } = fakeDeps(twoOnOneFlag());
    await runCommand(deps, 'prod', { command: 'start', id: 'testOne' }, NOW);
    await runCommand(
      deps,
      'prod',
      { command: 'finish', id: 'testOne', decision: 'drop' },
      NOW
    );
    await runCommand(deps, 'stage', { command: 'start', id: 'testTwo' }, NOW);
    await expect(
      runCommand(deps, 'stage', { command: 'start', id: 'testOne' }, NOW)
    ).rejects.toThrow(/testOne has finished/);
  });

  it('still lets a running test be started again', async () => {
    const { deps } = fakeDeps(twoOnOneFlag());
    for (const env of ['prod', 'stage'] as const) {
      await runCommand(deps, env, { command: 'start', id: 'testOne' }, NOW);
      await expect(
        runCommand(deps, env, { command: 'start', id: 'testOne' }, NOW)
      ).resolves.toBeUndefined();
    }
  });
});

describe('describeTests checks the prod store against tests.json', () => {
  const runningFile = (): TestsFile => {
    const [test] = readyFile().tests;
    return {
      tests: [
        {
          ...test,
          state: 'running',
          running: { version: 2, enrolment: 100, split: 50 },
        },
      ],
    };
  };
  const inStore = (version: number): StoreEntry => ({
    id: 'testOne',
    version,
    enrolment: 100,
    split: 50,
    paths: ['/works'],
  });

  it('says nothing when the store matches', () => {
    const lines = describeTests(runningFile(), [inStore(2)], [], new Date(NOW));
    expect(lines.join('\n')).not.toContain('differs');
  });

  it.each([
    ['an old version', [inStore(1)]],
    ['a missing entry', []],
  ])('names a test whose prod entry is %s', (_, prod) => {
    const lines = describeTests(runningFile(), prod, [], new Date(NOW));
    expect(lines.at(-1)).toBe(
      'The prod store differs from tests.json for testOne. Run the last prod command again to put it right.'
    );
  });

  it('names a finished test still in the prod store', () => {
    const file = runningFile();
    Object.assign(file.tests[0], { state: 'finished', running: null });
    const lines = describeTests(file, [inStore(2)], [], new Date(NOW), true);
    expect(lines.at(-1)).toContain('differs from tests.json for testOne');
  });
});

describe('describeTests with finished tests', () => {
  it('leaves them out unless asked for all', () => {
    const file = readyFile();
    file.tests.push({
      ...file.tests[0],
      id: 'oldTest',
      state: 'finished',
      decision: 'ship',
    });
    const hidden = describeTests(file, [], [], new Date(NOW));
    expect(hidden).toHaveLength(2);
    expect(hidden[1]).toBe('1 finished, not shown. --all shows them.');
    expect(describeTests(file, [], [], new Date(NOW), true)[1]).toContain(
      'oldTest: finished, ship'
    );
  });
});

describe('describeTests with a planned duration', () => {
  const runningFor28Days = (): TestsFile => {
    const [test] = readyFile().tests;
    return {
      tests: [
        {
          ...test,
          plannedDurationDays: 28,
          state: 'running',
          running: { version: 2, enrolment: 100, split: 50 },
          history: [
            ...test.history,
            {
              at: '2026-01-01T00:00:00.000Z',
              change: 'started',
              version: 1,
              enrolment: 5,
              split: 50,
            },
            {
              at: '2026-01-03T00:00:00.000Z',
              change: 'ramped',
              version: 2,
              enrolment: 100,
              split: 50,
            },
          ],
        },
      ],
    };
  };

  it('counts days from reaching the planned enrolment, not the ramp', () => {
    const [line] = describeTests(
      runningFor28Days(),
      [],
      [],
      new Date('2026-01-12T09:00:00.000Z')
    );
    expect(line).toContain('day 10 of 28, due to be read 2026-01-31');
  });

  it('says when a test is overdue', () => {
    const [line] = describeTests(
      runningFor28Days(),
      [],
      [],
      new Date('2026-02-01T09:00:00.000Z')
    );
    expect(line).toContain('overdue: planned for 28 days');
  });

  it('counts from a change that reaches the planned enrolment', () => {
    const file = runningFor28Days();
    file.tests[0].history[2] = {
      ...file.tests[0].history[2],
      change: 'changed',
      reason: 'Ramped with changeTest',
    } as (typeof file.tests)[0]['history'][number];
    const [line] = describeTests(
      file,
      [],
      [],
      new Date('2026-01-12T09:00:00.000Z')
    );
    expect(line).toContain('day 10 of 28');
  });

  it('names a stray entry once when both stores have it', () => {
    const stray = {
      id: 'stray',
      version: 1,
      enrolment: 5,
      split: 50,
      paths: ['/'],
    };
    const lines = describeTests(readyFile(), [stray], [stray], new Date(NOW));
    expect(lines.at(-1)).toBe('In a store but not in tests.json: stray');
  });

  it('waits for the ramp before counting', () => {
    const file = runningFor28Days();
    file.tests[0].history = file.tests[0].history.slice(0, 2);
    file.tests[0].running = { version: 1, enrolment: 5, split: 50 };
    const [line] = describeTests(file, [], [], new Date(NOW));
    expect(line).toContain('28 days once ramped to the planned enrolment');
  });
});
