import { ParsedUrlQuery } from 'querystring';

/**
 * Converts form data into the GET request that it would produce if it
 * were submitted in the shape of `ParsedUrlQuery`.
 */
export function formDataAsUrlQuery(form: HTMLFormElement): ParsedUrlQuery {
  const formData = new FormData(form);

  // see: https://github.com/microsoft/TypeScript/issues/30584
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore
  const url = new URLSearchParams(formData);

  const query = Array.from(url.entries()).reduce<ParsedUrlQuery>(
    (acc, [key, value]) => {
      if (Object.hasOwn(acc, key)) {
        const existing = acc[key];
        return {
          ...acc,
          [key]:
            typeof existing === 'string'
              ? [existing, value]
              : [...(existing ?? []), value],
        };
      }

      return {
        ...acc,
        [key]: value,
      };
    },
    {}
  );

  return query;
}
