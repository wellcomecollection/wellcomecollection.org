/** Override the current date and time.
 *
 * This is useful for anything that tests date-time logic -- you can specify
 * the precise time that the code under test believes it to be.
 *
 * For example:
 *
 *      import mockToday from '@weco/common/test/utils/date-mocks';
 *
 *      mockToday({ as: new Date('2021-10-30') });
 *
 * Any code running in this test will be told that the current date is 30 October 2021.
 *
 * Only `Date` is faked, so timers and promises still run in real time. The
 * clock is frozen at the given date rather than ticking on from it.
 */
function mockToday({ as: overrideDate }: { as: Date }) {
  // Fakes `Date` rather than spying on `today()` from `utils/dates`, for two
  // reasons: SWC compiles exports to read-only getters that `jest.spyOn`
  // can't replace, and `isFuture()`/`isPast()` call `today()` from inside
  // that module, so a spy wouldn't reach them anyway.
  jest.useFakeTimers({
    now: overrideDate,
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });
}

export default mockToday;
