import { plus } from '@weco/common/icons';
import { ServerDataContext } from '@weco/common/server-data/Context';
import { defaultServerData } from '@weco/common/server-data/types';
import { renderWithTheme } from '@weco/common/test/fixtures/test-helpers';

import Icon from '.';

const withBrandIcons = (brandIcons: boolean) => ({
  ...defaultServerData,
  toggles: {
    ...defaultServerData.toggles,
    featureFlags: { ...defaultServerData.toggles.featureFlags, brandIcons },
  },
});

// Stands in for a design system icon, drawn at 16px so we can tell it apart
const FakeBrandIcon = () => (
  <svg viewBox="0 0 16 16">
    <path data-testid="fake-brand-icon" d="M0 0h16v16H0z" />
  </svg>
);

const renderIcon = (brandIcons: boolean) =>
  renderWithTheme(
    <ServerDataContext.Provider value={withBrandIcons(brandIcons)}>
      <Icon icon={plus} brandIcon={FakeBrandIcon} />
    </ServerDataContext.Provider>
  );

describe('Icon', () => {
  describe('brandIcon', () => {
    it('is shown in place of the mapped brand icon when brandIcons is on', () => {
      const { getByTestId, container } = renderIcon(true);

      expect(getByTestId('fake-brand-icon')).toHaveClass('icon__shape');
      expect(container.querySelector('[data-component="icon"]')).toHaveStyle({
        width: '16px',
        height: '16px',
      });
    });

    it('falls back to `icon` when brandIcons is off', () => {
      const { queryByTestId, container } = renderIcon(false);

      expect(queryByTestId('fake-brand-icon')).not.toBeInTheDocument();
      expect(container.querySelector('.icon__shape')).toBeInTheDocument();
    });
  });
});
