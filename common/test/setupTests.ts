import '@testing-library/jest-dom';
import util from 'util';

// Mock undici for Jest tests
// The tests don't actually use undici's fetch - they mock the higher-level functions
// So we can provide a simple mock of the Agent class
jest.mock('undici', () => ({
  Agent: class MockAgent {
    constructor() {}
  },
  fetch: jest.fn(),
}));

Object.defineProperty(global, 'TextEncoder', {
  value: util.TextEncoder,
});

// This is required for dynamic imports to work in jest
// Solution from here: https://github.com/vercel/next.js/discussions/18855
jest.mock('next/dynamic', () => (func: () => Promise<unknown>) => {
  let component: ((...args: unknown[]) => unknown) | null = null;
  func().then(module => {
    component = (module as { default: typeof component }).default;
  });
  const DynamicComponent = (...args: unknown[]) => component?.(...args) ?? null;
  DynamicComponent.displayName = 'LoadableComponent';
  DynamicComponent.preload = jest.fn();
  return DynamicComponent;
});

// mockToday fakes `Date` with fake timers, which otherwise stay on for the rest
// of the file, so a test could pick up an earlier test's frozen date
afterEach(() => {
  jest.useRealTimers();
});
