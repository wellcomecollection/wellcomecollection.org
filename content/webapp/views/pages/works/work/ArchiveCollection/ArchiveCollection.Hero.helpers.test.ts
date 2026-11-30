import { getAccessSummary } from './ArchiveCollection.Hero.helpers';

describe('getAccessSummary', () => {
  it('shows the online count when anything is online, even if some is requestable', () => {
    expect(getAccessSummary({ onlineCount: 34, requestableCount: 34 })).toBe(
      '34 items available online'
    );
  });

  it('falls back to the requestable count when nothing is online', () => {
    expect(getAccessSummary({ onlineCount: 0, requestableCount: 69 })).toBe(
      '69 items available by request'
    );
  });

  it('shows 0 items available online when there is neither', () => {
    expect(getAccessSummary({ onlineCount: 0, requestableCount: 0 })).toBe(
      '0 items available online'
    );
  });

  it('formats large counts with thousands separators', () => {
    expect(
      getAccessSummary({ onlineCount: 4904, requestableCount: 5349 })
    ).toBe('4,904 items available online');
  });

  it('uses the singular for one item', () => {
    expect(getAccessSummary({ onlineCount: 1, requestableCount: 0 })).toBe(
      '1 item available online'
    );
    expect(getAccessSummary({ onlineCount: 0, requestableCount: 1 })).toBe(
      '1 item available by request'
    );
  });
});
