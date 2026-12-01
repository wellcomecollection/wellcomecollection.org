import { formDataAsUrlQuery } from './forms';

function makeForm(html: string): HTMLFormElement {
  const form = document.createElement('form');
  form.innerHTML = html;
  return form;
}

describe('formDataAsUrlQuery', () => {
  it('returns one value per field', () => {
    const form = makeForm(`
      <input name="query" value="cats" />
      <input name="page" value="2" />
    `);

    expect(formDataAsUrlQuery(form)).toEqual({ query: 'cats', page: '2' });
  });

  it('collects a repeated field into an array, in form order', () => {
    const form = makeForm(`
      <input type="checkbox" name="format" value="books" checked />
      <input type="checkbox" name="format" value="pictures" checked />
      <input type="checkbox" name="format" value="archives" checked />
    `);

    expect(formDataAsUrlQuery(form)).toEqual({
      format: ['books', 'pictures', 'archives'],
    });
  });

  it('leaves out unchecked checkboxes and keeps empty text fields', () => {
    const form = makeForm(`
      <input type="checkbox" name="format" value="books" />
      <input name="query" value="" />
    `);

    expect(formDataAsUrlQuery(form)).toEqual({ query: '' });
  });
});
