import { redactAccessTokensFromPayload } from '@weco/common/utils/redact-access-tokens';

import { server as serverApmConfig } from './apmConfig';

function initApm(serviceName: string): void {
  const config = serverApmConfig(serviceName);
  if (process.env.NODE_ENV !== 'test' && config.serverUrl) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const agent = require('elastic-apm-node').start(config);

    // APM sends an error's own fields (e.g. a Prismic error's `url`) and the
    // URL of every outgoing request in its span, both with the token in them
    agent.addErrorFilter(redactAccessTokensFromPayload);
    agent.addSpanFilter(redactAccessTokensFromPayload);
  }
}

// This needs to be the first module loaded in the application
module.exports = initApm;
