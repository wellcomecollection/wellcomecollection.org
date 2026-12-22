declare module 'tqdm' {
  function tqdm<T>(
    iter: Iterable<T> | AsyncIterable<T>,
    options?: Record<string, unknown>
  ): Generator<T> | AsyncGenerator<T>;
  export = tqdm;
}
