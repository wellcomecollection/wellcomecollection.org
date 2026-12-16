import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { archive, folder } from '@weco/common/icons';
import Button from '@weco/common/views/components/Buttons';
import Icon from '@weco/common/views/components/Icon';
import { useIsArchiveContext } from '@weco/content/contexts/IsArchiveContext';
import { Work } from '@weco/content/services/wellcome/catalogue/types';
import { getArchiveAncestorArray } from '@weco/content/utils/works';
import WorkLink from '@weco/content/views/components/WorkLink';
import WorkTitle from '@weco/content/views/components/WorkTitle';

// One line tall and offset by .crumb-inner's top padding, so the icon centres
// on the first line of the crumb's text whatever size it renders at
const CrumbIcon = styled.span`
  display: flex;
  flex-shrink: 0;
  align-items: center;
  height: 1lh;
  margin-top: 3px;
`;

const ArchiveBreadcrumbNav = styled.nav`
  * {
    font-weight: normal !important;
    font-size: 14px !important;
  }

  ul {
    list-style: none;
    margin: 0 0 10px;
    padding: 0;
    display: inline-flex;
    align-items: flex-start;
  }

  /* Ignoring linting here as it's quite complex */
  /* stylelint-disable no-descending-specificity */
  li {
    .crumb-inner {
      display: flex;
      align-items: baseline;
      padding: 3px 8px;
      max-width: 35em;
    }

    position: relative;
    margin-right: 24px;

    &::after {
      content: '>';
      position: absolute;
      top: 0;
      right: -15px;
      color: #888;
    }

    &:last-child {
      margin-right: 0;

      &::after {
        display: none;
      }
    }

    ul {
      display: block;
      white-space: normal;

      li {
        margin-bottom: 1px;

        &::after {
          display: none;
        }

        &:last-child {
          &::after {
            display: none;
          }
        }
      }
    }
  }
  /* stylelint-enable no-descending-specificity */
`;

type Props = {
  work: Work;
};

const ArchiveBreadcrumb: FunctionComponent<Props> = ({ work }) => {
  const archiveAncestorArray = getArchiveAncestorArray(work);
  const firstCrumb = archiveAncestorArray[0];
  const middleCrumbs =
    archiveAncestorArray.length > 1 ? archiveAncestorArray.slice(1) : [];
  const lastCrumb = {
    id: work.id,
    title: work.title,
    alternativeTitles: work.alternativeTitles,
    referenceNumber: work.referenceNumber,
  };
  const isArchive = useIsArchiveContext();

  return isArchive ? (
    <ArchiveBreadcrumbNav>
      <ul>
        {firstCrumb && (
          <li style={{ display: 'flex' }}>
            <CrumbIcon>
              <Icon icon={archive} matchText />
            </CrumbIcon>
            <WorkLink
              id={firstCrumb.id}
              className="crumb-inner"
              data-gtm-trigger="work_breadcrumb_link"
            >
              <WorkTitle title={firstCrumb.title} />
            </WorkLink>
          </li>
        )}
        {middleCrumbs.length > 1 && (
          <li>
            <div style={{ position: 'relative', top: '-5px' }}>
              <Button
                variant="DropdownButton"
                label="…"
                buttonType="inline"
                id="archive-breadcrumbs"
              >
                <ul>
                  {middleCrumbs.map(crumb => {
                    return (
                      <li key={crumb.id} style={{ display: 'flex' }}>
                        <CrumbIcon>
                          <Icon icon={folder} matchText />
                        </CrumbIcon>
                        <WorkLink
                          id={crumb.id}
                          className="crumb-inner"
                          data-gtm-trigger="work_breadcrumb_link"
                        >
                          <WorkTitle
                            title={`${crumb.title} ${crumb.referenceNumber}`}
                          />
                        </WorkLink>
                      </li>
                    );
                  })}
                </ul>
              </Button>
            </div>
          </li>
        )}
        {middleCrumbs.length === 1 && (
          <>
            {middleCrumbs.map(crumb => {
              return (
                <li key={crumb.id} style={{ display: 'flex' }}>
                  <CrumbIcon>
                    <Icon icon={folder} matchText />
                  </CrumbIcon>
                  <WorkLink
                    id={crumb.id}
                    className="crumb-inner"
                    data-gtm-trigger="work_breadcrumb_link"
                  >
                    <WorkTitle
                      title={`${crumb.title}${
                        crumb.referenceNumber ? ` ${crumb.referenceNumber}` : ''
                      }`}
                    />
                  </WorkLink>
                </li>
              );
            })}
          </>
        )}
        {lastCrumb && (
          <li style={{ display: 'flex' }}>
            <CrumbIcon>
              <Icon icon={folder} matchText />
            </CrumbIcon>
            <span className="crumb-inner">
              <WorkTitle
                title={`${lastCrumb.title}${
                  lastCrumb.referenceNumber
                    ? ` ${lastCrumb.referenceNumber}`
                    : ''
                }`}
              />
            </span>
          </li>
        )}
      </ul>
    </ArchiveBreadcrumbNav>
  ) : null;
};

export default ArchiveBreadcrumb;
