import { getCookies } from 'cookies-next';
import { NextPage } from 'next';
import { FunctionComponent, useEffect, useState } from 'react';
import styled from 'styled-components';

import { isValidKioskMode } from '@weco/common/contexts/KioskContext/is-valid-kiosk-mode';
import {
  DefaultErrorText,
  errorMessages,
  GoneErrorText,
  NotFoundErrorText,
} from '@weco/common/data/errors';
import { underConstruction } from '@weco/common/icons';
import { headerBackgroundLs } from '@weco/common/utils/backgrounds';
import { dangerouslyGetEnabledToggles } from '@weco/common/utils/cookies';
import { isNotUndefined } from '@weco/common/utils/type-guards';
import Icon from '@weco/common/views/components/Icon';
import {
  ContaineredLayout,
  gridSize8,
} from '@weco/common/views/components/Layout';
import PageHeader from '@weco/common/views/components/PageHeader';
import { HEADER_SPACE_SIZE } from '@weco/common/views/components/PageHeader/PageHeader.styles';
import Space from '@weco/common/views/components/styled/Space';
import SpacingComponent from '@weco/common/views/components/styled/SpacingComponent';
import SpacingSection from '@weco/common/views/components/styled/SpacingSection';
import PageLayout from '@weco/common/views/layouts/PageLayout';
import { personalFeatureFlagValue } from '@weco/toggles';
import betaTests from '@weco/toggles/tests';
import togglesList from '@weco/toggles/toggles';

const MessageBar = styled(Space).attrs({
  $h: { size: 'md', properties: ['padding-left', 'padding-right'] },
  $v: { size: 'md', properties: ['padding-top', 'padding-bottom'] },
})`
  background: ${props => props.theme.color('yellow.30')};
  display: flex;
  position: relative;

  .icon {
    transform: translateY(0.1em);
  }
`;

/** This shows the user a list of toggles they currently have enabled, e.g.
 *
 *      You have the following toggles set: apiToolbar, stagingApi
 *
 * Sometimes toggles may cause errors on the site which aren't visible to
 * the public (e.g. the staging API toggle).
 *
 * Staff send us screenshots to show us the site is broken, and it may not
 * be immediately obvious why we can't reproduce the error.  This gives us
 * more information to help debug errors quickly.
 *
 * The only people who should have toggles enabled are Wellcome staff, and
 * this message only shows if you've enabled at least one toggle, so this
 * won't going to cause confusing messages to be shown to the public.
 *
 * We add a brightly coloured background to emphasise this isn't part of the
 * regular error page.
 */
const TogglesMessage: FunctionComponent = () => {
  // Note: we use this slightly non-standard construction rather than
  // useFeatureFlags() because we don't have access to the server data context
  // here -- we can't use getServerSideProps on an error page.
  // See https://nextjs.org/docs/messages/404-get-initial-props
  const [toggles, setToggles] = useState<string[]>([]);
  const [isKioskDevice, setIsKioskDevice] = useState(false);

  useEffect(() => {
    setIsKioskDevice(isValidKioskMode(getCookies().toggle_kioskMode));
    setToggles(() => {
      const cookies = getCookies();

      // dangerouslyGetEnabledToggles returns a list with of all toggle cookies that are set.
      // Those prefixed with a ! have a false value and we only need to show the toggles with a value of true here
      const activeTogglesInBrowser = dangerouslyGetEnabledToggles(
        cookies
      ).filter(v => !v.startsWith('!'));

      // Get the readable name - for a mode or phased flag, also show which
      // option/phase is selected (e.g. "API environment (Stage)"), since
      // knowing one is merely "on" isn't enough to debug from - unlike a
      // feature flag, their behaviour depends entirely on which was picked.
      if (activeTogglesInBrowser.length > 0) {
        const flattenedTogglesList = [
          ...togglesList.featureFlags,
          ...togglesList.modes,
          ...togglesList.phasedFlags,
          ...betaTests,
        ];
        const activeToggleNames = activeTogglesInBrowser
          .map(id => {
            const toggle = Object.values(flattenedTogglesList).find(
              t => t.id === id
            );

            // A cookie for a toggle that's been removed isn't worth listing
            if (!toggle) return undefined;

            const mode = togglesList.modes.find(m => m.id === id);
            const phasedFlag = togglesList.phasedFlags.find(f => f.id === id);

            // Normalised to a plain shape rather than left as the union of
            // ModeOption[]/PhaseDefinition[] - TS can't unify .find() across
            // two differently-shaped readonly array types (it resolves the
            // callback parameter to an intersection, which collapses to
            // never once the two toggles' option literals diverge enough).
            const options: { id: string; label: string }[] | undefined =
              mode?.options.map(o => ({ id: o.id, label: o.label })) ??
              phasedFlag?.phases.map(p => ({ id: p.id, label: p.label }));
            const optionValue = cookies[`toggle_${id}`];
            if (!options) {
              // A personal "off" on an experimental flag means seeing a
              // different version from the public, so it's worth listing
              const isPersonalOff =
                'type' in toggle &&
                personalFeatureFlagValue(toggle, optionValue) === false;
              return isPersonalOff ? `${toggle.title} (off)` : toggle.title;
            }

            const option = options.find(o => o.id === optionValue);
            return `${toggle.title} (${option?.label ?? optionValue})`;
          })
          .filter(isNotUndefined);
        return activeToggleNames;
      } else {
        return [];
      }
    });
  }, []);

  return toggles.length > 0 ? (
    <Space $v={{ size: 'md', properties: ['margin-top'] }}>
      <ContaineredLayout gridSizes={gridSize8()}>
        <MessageBar>
          <Space $h={{ size: 'xs', properties: ['margin-right'] }}>
            <Icon icon={underConstruction} />
          </Space>
          <Space $h={{ size: 'xs', properties: ['margin-right'] }}>
            You have the following toggles set:
            <ul>
              {toggles.map(t => (
                <li key={t}>
                  <strong>{t}</strong>
                </li>
              ))}
            </ul>
            {/* Kiosk devices are set up and reset from the dashboard only, so there's nothing for a visitor to link to or reset */}
            {isKioskDevice ? (
              <>This could be what is causing this page to error.</>
            ) : (
              <>
                This could be what is causing this page to error. You can{' '}
                <a
                  href="https://dash.wellcomecollection.org/toggles/?resetToggles"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  reset all your toggles
                </a>
                , or{' '}
                <a
                  href="https://dash.wellcomecollection.org/toggles"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  choose which to change in the dashboard
                </a>
                .
              </>
            )}
          </Space>
        </MessageBar>
      </ContaineredLayout>
    </Space>
  ) : null;
};

const SafariPreviewMessage: FunctionComponent = () => {
  const [showPreviewSafariMessage, setShowPreviewSafariMessage] =
    useState(false);

  useEffect(() => {
    const isSafari =
      !navigator.userAgent.includes('Chrome') &&
      navigator.userAgent.includes('Safari');
    const isPreview = window.location.host.includes('preview.');

    setShowPreviewSafariMessage(isSafari && isPreview);
  }, []);

  return showPreviewSafariMessage ? (
    <Space $v={{ size: 'md', properties: ['margin-top'] }}>
      <ContaineredLayout gridSizes={gridSize8()}>
        <MessageBar>
          <Space $h={{ size: 'xs', properties: ['margin-right'] }}>
            <Icon icon={underConstruction} />
          </Space>
          <Space $h={{ size: 'xs', properties: ['margin-right'] }}>
            Prismic previews do not work in Safari. Please use a different
            browser, or enable cross-site cookies.
          </Space>
        </MessageBar>
      </ContaineredLayout>
    </Space>
  ) : null;
};

const getErrorMessage = (statusCode: number) => {
  switch (statusCode) {
    case 404:
      return <NotFoundErrorText />;
    case 410:
      return <GoneErrorText />;
    default:
      return <DefaultErrorText />;
  }
};

type Props = {
  statusCode?: number;
  title?: string;
};

const ErrorPage: NextPage<Props> = ({ statusCode = 500, title }) => {
  // An empty title (e.g. an API error with no description) gets the default too
  const errorMessage = title
    ? title
    : statusCode in errorMessages
      ? errorMessages[statusCode]
      : errorMessages[500];

  return (
    <PageLayout
      title={String(statusCode)}
      description={String(statusCode)}
      url={{ pathname: '/' }}
      jsonLd={{ '@type': 'WebPage' }}
      openGraphType="website"
      hideNewsletterPromo
    >
      <Space $v={{ size: HEADER_SPACE_SIZE, properties: ['padding-bottom'] }}>
        <PageHeader
          variant="basic"
          breadcrumbs={{ items: [] }}
          labels={undefined}
          title={errorMessage}
          backgroundTexture={headerBackgroundLs}
          highlightHeading
        />
        <SpacingSection>
          <SpacingComponent>
            <SafariPreviewMessage />
            <TogglesMessage />
            {getErrorMessage(statusCode)}
          </SpacingComponent>
        </SpacingSection>
      </Space>
    </PageLayout>
  );
};

export default ErrorPage;
