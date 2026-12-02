import { listedTests, TestsFile } from './beta-test-definitions';
import { entry, NOW, ready, running } from './beta-test-fixtures';
import { applyCommand } from './beta-test-state';
import {
  checkGaLength,
  checkStoreValue,
  prodStoreValue,
  STAGE_CANARY,
  withStageCanary,
} from './beta-test-store';

describe('what the stores and toggles.json hold', () => {
  const file: TestsFile = {
    tests: [
      running(5, { flag: 'someFlag', value: 'true' }),
      ready({ id: 'testTwo' }),
      applyCommand(
        { tests: [ready({ id: 'testThree' })] },
        { command: 'finish', id: 'testThree', decision: 'drop' },
        NOW
      ).tests[0],
    ],
  };

  it('puts only running tests in the prod store, with their flag', () => {
    expect(prodStoreValue(file)).toEqual([
      {
        id: 'testOne',
        version: 1,
        enrolment: 5,
        split: 50,
        paths: ['/works'],
        flag: 'someFlag',
        value: 'true',
      },
    ]);
  });

  it('lists tests that haven’t finished in toggles.json', () => {
    expect(listedTests(file)).toEqual([
      { id: 'testOne', title: 'Test one', paths: ['/works'], state: 'running' },
      { id: 'testTwo', title: 'Test one', paths: ['/works'], state: 'ready' },
    ]);
  });
});

describe('withStageCanary', () => {
  it('keeps the canary first, once, whatever the store held', () => {
    expect(withStageCanary([])).toEqual([STAGE_CANARY]);
    expect(withStageCanary([entry('testOne'), STAGE_CANARY])).toEqual([
      STAGE_CANARY,
      entry('testOne'),
    ]);
  });
});

describe('checkStoreValue', () => {
  it('refuses a value over 1 KB', () => {
    const entries = Array.from({ length: 16 }, (_, i) => entry(`test${i}`));
    expect(() => checkStoreValue(entries.slice(0, 2))).not.toThrow();
    expect(() => checkStoreValue(entries)).toThrow(/1024/);
  });
});

describe('checkGaLength', () => {
  const longId = (n: number) => `${'a'.repeat(30)}${n}`;

  it('refuses tests on the same pages that would go over 100 characters', () => {
    const others = [entry(longId(1)), entry(longId(2), ['/works/abc'])];
    expect(() => checkGaLength(entry(longId(3)), others)).toThrow(/100/);
  });

  it('counts only the tests that share a page', () => {
    // No page has both /works/a and /works/b, so a page has at most two tests
    const others = [
      entry(longId(1), ['/works/a']),
      entry(longId(2), ['/works/b']),
    ];
    expect(() => checkGaLength(entry(longId(3)), others)).not.toThrow();
  });

  it('ignores tests on other pages', () => {
    const others = [
      entry(longId(1), ['/search']),
      entry(longId(2), ['/events']),
    ];
    expect(() => checkGaLength(entry(longId(3)), others)).not.toThrow();
  });
});
