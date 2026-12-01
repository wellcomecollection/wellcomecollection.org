import * as prismic from '@prismicio/client';

import {
  redactAccessTokens,
  redactAccessTokensFromConsole,
  redactAccessTokensFromPayload,
} from './redact-access-tokens';

const prismicUrl =
  'https://wellcomecollection.cdn.prismic.io/api/v2/documents/search?q=x&ref=abc&access_token=not-a-real-token&x-c=js-7.23.0';

describe('redactAccessTokens', () => {
  it('replaces the token and keeps the rest of the URL', () => {
    expect(redactAccessTokens(prismicUrl)).toBe(
      'https://wellcomecollection.cdn.prismic.io/api/v2/documents/search?q=x&ref=abc&access_token=[redacted]&x-c=js-7.23.0'
    );
  });

  it('leaves text without a token alone', () => {
    expect(redactAccessTokens('GET /stories 200')).toBe('GET /stories 200');
  });
});

describe('redactAccessTokensFromPayload', () => {
  it('redacts strings anywhere in an APM payload', () => {
    const payload = {
      exception: { message: 'Server error', attributes: { url: prismicUrl } },
    };

    expect(
      redactAccessTokensFromPayload(payload).exception.attributes.url
    ).toContain('access_token=[redacted]');
  });

  it('keeps a quote straight after the token', () => {
    const payload = {
      message: 'Request to "https://example.test/?access_token=secret" failed',
    };

    expect(redactAccessTokensFromPayload(payload).message).toBe(
      'Request to "https://example.test/?access_token=[redacted]" failed'
    );
  });

  it('keeps a newline straight after the token, and the text after it', () => {
    const payload = {
      message: 'url: https://example.test/?access_token=secret\nresponse: 500',
    };

    expect(redactAccessTokensFromPayload(payload).message).toBe(
      'url: https://example.test/?access_token=[redacted]\nresponse: 500'
    );
  });
});

describe('redactAccessTokensFromConsole', () => {
  const originalError = console.error;
  const originalLog = console.log;
  const originalDir = console.dir;
  let printed: string[];

  beforeEach(() => {
    printed = [];
    console.error = jest.fn((text: string) => printed.push(text));
    console.log = jest.fn((text: string) => printed.push(text));
    redactAccessTokensFromConsole();
  });

  afterEach(() => {
    console.error = originalError;
    console.log = originalLog;
    console.dir = originalDir;
  });

  it('redacts the token from a printed Prismic error', () => {
    console.error(new prismic.PrismicError('Server error', prismicUrl, ''));

    expect(printed[0]).toContain('access_token=[redacted]');
    expect(printed[0]).not.toContain('not-a-real-token');
  });

  it('redacts the token from console.dir', () => {
    console.dir(new prismic.PrismicError('Server error', prismicUrl, ''));

    expect(printed[0]).toContain('access_token=[redacted]');
    expect(printed[0]).not.toContain('not-a-real-token');
  });

  it('still prints everything else', () => {
    console.log('Received HTTP %i from %s', 503, 'the API');

    expect(printed[0]).toBe('Received HTTP 503 from the API');
  });
});
