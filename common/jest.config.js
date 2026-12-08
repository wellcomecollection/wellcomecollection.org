'use-strict';

const nextJest = require('next/jest');
const path = require('path');

// No `dir`: common isn't a Next app (next/jest requires a pages directory when
// given one), so there's no next.config to load.
const createJestConfig = nextJest();

// Transform `@wellcometrust/wellcome-design-system`, `@wellcometrust/wellcome-icons`,
// `@prismicio`, and `esm-env` because they ship ESM syntax which Jest can't
// parse unless it's transformed. next/jest appends custom
// transformIgnorePatterns to its own `/node_modules/` one rather than
// replacing it, and Jest leaves a file uncompiled if any pattern matches, so
// this overwrites the list after next/jest has built the config.
const transformIgnorePatterns = [
  '/node_modules/(?!(?:@wellcometrust/wellcome-(?:design-system|icons)|@prismicio|esm-env)/)',
];

module.exports = async () => {
  const config = await createJestConfig({
    setupFilesAfterEnv: ['<rootDir>/test/setupTests.ts'],
    testPathIgnorePatterns: ['lib'],
    testEnvironment: 'jest-environment-jsdom',
    // `@wellcometrust/wellcome-icons` only exports an `import` condition, which
    // Jest's CommonJS resolver doesn't match, so point it at the ESM entry
    moduleNameMapper: {
      '^@wellcometrust/wellcome-icons$': path.join(
        path.dirname(
          require.resolve('@wellcometrust/wellcome-icons/package.json')
        ),
        'dist/index.js'
      ),
    },
  })();

  return { ...config, transformIgnorePatterns };
};
