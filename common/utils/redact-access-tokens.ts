import { format, inspect, InspectOptions } from 'util';

const ACCESS_TOKEN = /access_token=[^&'"\s]+/g;

export const redactAccessTokens = (text: string): string =>
  text.replace(ACCESS_TOKEN, 'access_token=[redacted]');

// For APM filters: APM sends an error's own fields, and the URL of every
// outgoing request as part of its span. Each string is redacted before it's
// encoded, so JSON escapes (`\"`, `\n`) are left intact.
export const redactAccessTokensFromPayload = <Payload>(
  payload: Payload
): Payload =>
  JSON.parse(
    JSON.stringify(payload, (_, value) =>
      typeof value === 'string' ? redactAccessTokens(value) : value
    )
  );

/**
 * Prismic's client puts our access token in the URL of every request, and its
 * errors keep that URL. Next prints any error a page throws, so without this
 * the token would end up in our logs. Call it once when the server starts.
 */
export function redactAccessTokensFromConsole(): void {
  const log = console.log;

  for (const method of ['debug', 'info', 'log', 'warn', 'error'] as const) {
    const print = console[method];
    console[method] = (...args: unknown[]) =>
      print(redactAccessTokens(format(...args)));
  }

  // Node's console.dir writes inspect()'s output straight to stdout rather than
  // through console.log, so it needs its own wrapper. customInspect: false is
  // what console.dir uses by default.
  console.dir = (item?: unknown, options?: InspectOptions) =>
    log(
      redactAccessTokens(inspect(item, { customInspect: false, ...options }))
    );
}
