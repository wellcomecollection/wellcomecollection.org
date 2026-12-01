import { FunctionComponent } from 'react';

import { Contributor } from '@weco/common/model/catalogue';
import { LinkProps } from '@weco/common/model/link-props';
import { LicenseData } from '@weco/common/utils/licenses';
import Button from '@weco/common/views/components/Buttons';
import Space from '@weco/common/views/components/styled/Space';
import { Work } from '@weco/content/services/wellcome/catalogue/types';
import { conceptOrSearchLink, getGenreTags } from '@weco/content/utils/works';
import Tags, { TagType } from '@weco/content/views/components/Tags';
import { toWorkLink } from '@weco/content/views/components/WorkLink';

import {
  DetailsButtons,
  DetailsGroup,
  DetailsLabel,
  DetailsList,
  DetailsSection,
  DetailsValue,
  Title,
} from './ImageSidebar.styles';

type Props = {
  work: Work;
  title: string;
  openImageLink?: LinkProps;
  date?: string;
  contributor?: Contributor;
  license?: LicenseData;
};

const ImageSidebarDetails: FunctionComponent<Props> = ({
  work,
  title,
  openImageLink,
  date,
  contributor,
  license,
}) => {
  const contributorTags: TagType[] = contributor
    ? [
        {
          textParts: [contributor.agent.label],
          linkAttributes: conceptOrSearchLink({
            id: contributor.agent.id,
            filterKey: 'contributors.agent.label',
            filterValue: contributor.agent.label,
          }),
        },
      ]
    : [];
  const techniqueTags = getGenreTags(work);

  const hasDetailsList =
    !!date ||
    !!work.physicalDescription ||
    contributorTags.length > 0 ||
    techniqueTags.length > 0 ||
    !!license;

  return (
    <Space $v={{ size: 'md', properties: ['margin-bottom'] }}>
      <DetailsSection>
        {title && <Title dangerouslySetInnerHTML={{ __html: title }} />}

        <DetailsButtons>
          {openImageLink && (
            <Button
              variant="ButtonSolidLink"
              hierarchy="primary"
              text="Open image"
              link={openImageLink}
            />
          )}
          <Button
            variant="ButtonSolidLink"
            hierarchy="secondary"
            text="Read full details"
            link={toWorkLink({ id: work.id })}
          />
        </DetailsButtons>

        {hasDetailsList && (
          <DetailsList>
            {date && (
              <DetailsGroup>
                <DetailsLabel>Date:</DetailsLabel>
                <DetailsValue>{date}</DetailsValue>
              </DetailsGroup>
            )}
            {work.physicalDescription && (
              <DetailsGroup>
                <DetailsLabel>Physical description:</DetailsLabel>
                <DetailsValue
                  dangerouslySetInnerHTML={{
                    __html: work.physicalDescription,
                  }}
                />
              </DetailsGroup>
            )}
            {contributorTags.length > 0 && (
              <DetailsGroup>
                <DetailsLabel>Contributor:</DetailsLabel>
                <DetailsValue>
                  <Tags tags={contributorTags} isFirstPartBold={false} />
                </DetailsValue>
              </DetailsGroup>
            )}
            {techniqueTags.length > 0 && (
              <DetailsGroup>
                <DetailsLabel>Technique:</DetailsLabel>
                <DetailsValue>
                  <Tags tags={techniqueTags} isFirstPartBold={false} />
                </DetailsValue>
              </DetailsGroup>
            )}
            {license && (
              <DetailsGroup>
                <DetailsLabel>Licence:</DetailsLabel>
                <DetailsValue>
                  {license.url ? (
                    <a rel="license" href={license.url}>
                      {license.label}
                    </a>
                  ) : (
                    license.label
                  )}
                </DetailsValue>
              </DetailsGroup>
            )}
          </DetailsList>
        )}
      </DetailsSection>
    </Space>
  );
};

export default ImageSidebarDetails;
