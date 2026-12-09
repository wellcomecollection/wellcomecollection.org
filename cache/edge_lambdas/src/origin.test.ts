import { Context } from 'aws-lambda';

import * as origin from './origin';
import testRequest from './test_event_request';

test('request', async () => {
  const requestResult = await origin.request(testRequest, {} as Context);

  expect(typeof requestResult).toBe('object');
});
