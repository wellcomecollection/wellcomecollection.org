const nextJest = require('next/jest');
const path = require('path');

// No `dir`: given one, next/jest also loads that app's .env files into the
// tests, which locally hold real credentials.
const createJestConfig = nextJest();

// These ship ESM syntax, which Jest can't parse unless it's transformed.
// next/jest appends custom transformIgnorePatterns to its own `/node_modules/`
// one rather than replacing it, and Jest leaves a file uncompiled if any pattern matches,
// so this overwrites the list after next/jest has built the config.
const transformIgnorePatterns = [
  '/node_modules/(?!(?:jose|@panva/hkdf|@wellcometrust/wellcome-(?:design-system|icons)|@prismicio|esm-env)/)',
];

module.exports = async () => {
  const clientConfig = await createJestConfig({
    displayName: 'client',
    testMatch: ['<rootDir>/**/*.test.ts*'],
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
    setupFilesAfterEnv: ['<rootDir>/test/jest-setup.ts'],
  })();

  /** @type {import('jest').Config} */
  return {
    projects: [
      {
        displayName: 'server',
        preset: 'ts-jest',
        testEnvironment: 'node',
        testMatch: [
          '<rootDir>/pages/**/*.test.ts',
          '<rootDir>/components/**/*.test.ts',
          '<rootDir>/views/**/*.test.ts',
          '<rootDir>/test/*.test.ts',
        ],
      },
      { ...clientConfig, transformIgnorePatterns },
    ],
  };
};
