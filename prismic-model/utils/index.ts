export const removeUndefinedProps = (obj: unknown) => {
  return JSON.parse(JSON.stringify(obj));
};

export const printDelta = (id: string, delta: unknown): void => {
  console.info('------------------------');

  console.log(`Diff on ${id}:`);

  console.info('------------------------');

  console.log(delta);

  console.info('------------------------');
};
