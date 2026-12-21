const nextJest = require('next/jest');

// Uses Next's own compiler, so the tests build the code the same way the
// dashboard does, and no Babel config is needed (one would switch Next's
// build over to Babel too)
const createJestConfig = nextJest({ dir: './' });

module.exports = createJestConfig({
  moduleNameMapper: {
    '^@weco/dash/(.*)$': '<rootDir>/$1',
  },
});
