import { FunctionComponent } from 'react';
import styled from 'styled-components';

import { useSearchContext } from '@weco/common/contexts/SearchContext';
import { thematicBrowsingPaths } from '@weco/common/data/hardcoded-ids';
import {
  useFeatureFlags,
  usePhasedFlags,
} from '@weco/common/server-data/Context';
import { typography } from '@weco/common/utils/classnames';
import { capitalize } from '@weco/common/utils/grammar';
import { isNotUndefined } from '@weco/common/utils/type-guards';
import Breadcrumb, {
  getBreadcrumbItems,
} from '@weco/common/views/components/Breadcrumb';
import Layout, {
  gridSize10,
  gridSize8,
} from '@weco/common/views/components/Layout';
import Space from '@weco/common/views/components/styled/Space';
import { pageBackgroundColor } from '@weco/common/views/themes/config';
import { useConceptPageContext } from '@weco/content/contexts/ConceptPageContext';
import { Concept } from '@weco/content/services/wellcome/catalogue/types';
import BackToResults from '@weco/content/views/components/BackToResults';
import HeaderColourBand from '@weco/content/views/components/HeaderColourBand';
import SourcedDescription from '@weco/content/views/components/SourcedDescription';
import { phaseIsAtLeast } from '@weco/toggles';

import RelatedConceptsGroup from './concept.RelatedConceptsGroup';

const AlternativeLabels = styled(Space).attrs({
  className: typography('body', 'sm', 'regular'),
  $v: { size: 'sm', properties: ['margin-bottom'] },
})`
  display: flex;
  flex-wrap: wrap;
  gap: ${props => props.theme.spacingUnits['100']}px;
  color: ${props => props.theme.color('neutral.700')};
`;

const AlternativeLabel = styled.span.attrs({
  className: typography('body', 'sm', 'regular'),
})`
  border-right: 1px solid ${props => props.theme.color('neutral.700')};
  padding-right: ${props => props.theme.spacingUnits['100']};

  &:last-of-type {
    border-right: 0;
  }
`;

const ThemeAlternativeLabels: FunctionComponent<{
  alternativeLabels?: string[];
}> = ({ alternativeLabels }) => {
  if (!alternativeLabels || alternativeLabels.length === 0) {
    return null;
  }

  return (
    <AlternativeLabels>
      {alternativeLabels.map(label => (
        <AlternativeLabel key={label}>{capitalize(label)}</AlternativeLabel>
      ))}
    </AlternativeLabels>
  );
};

const getBreadcrumbParent = ({
  type,
}: {
  type: string;
}): { text: string; url: string } | undefined => {
  switch (type) {
    case 'Genre':
    case 'Concept':
    case 'Meeting':
    case 'Period':
      return {
        text: 'Types and techniques',
        url: thematicBrowsingPaths.typesAndTechniques,
      };
    case 'Subject':
      return {
        text: 'Subjects',
        url: thematicBrowsingPaths.subjects,
      };
    case 'Person':
    case 'Organisation':
    case 'Agent':
      return {
        text: 'People and organisations',
        url: thematicBrowsingPaths.peopleAndOrganisations,
      };
    default:
      return undefined;
  }
};

const ThemeHeader: FunctionComponent<{
  concept: Concept;
  hasImages?: boolean;
}> = ({ concept, hasImages }) => {
  const { themePagesAllFields } = useFeatureFlags();
  const { thematicBrowsingPhases } = usePhasedFlags();
  const { config } = useConceptPageContext();
  const { isFromImageSearch, link: searchLink } = useSearchContext();
  const showBackToResults = isFromImageSearch && !!searchLink.href?.query;
  const showThematicBrowsing = phaseIsAtLeast(
    thematicBrowsingPhases,
    'categoryPages'
  );

  const { narrowerThan, fieldsOfWork, people, relatedTo, broaderThan } =
    concept.relatedConcepts || {};

  const breadcrumbs = showThematicBrowsing
    ? getBreadcrumbItems(
        'collections',
        [getBreadcrumbParent({ type: concept.type })].filter(isNotUndefined)
      )
    : getBreadcrumbItems('collections');

  return (
    <HeaderColourBand
      paddingTopSize="md"
      paddingBottomCss={theme => `padding-bottom: ${theme.gutter.xlarge};`}
      decorativeEdgeColor={hasImages ? 'neutral.700' : pageBackgroundColor}
    >
      <Space $v={{ size: 'sm', properties: ['margin-bottom'] }}>
        {showBackToResults ? (
          <BackToResults />
        ) : (
          <Breadcrumb items={breadcrumbs.items} />
        )}
      </Space>

      <Layout gridSizes={gridSize10(false)}>
        <h1 className={typography('heading', 'xxl', 'strong', 'brand')}>
          {concept.displayLabel}
        </h1>
        {themePagesAllFields && (
          <ThemeAlternativeLabels
            alternativeLabels={concept.alternativeLabels}
          />
        )}
      </Layout>

      {concept.description &&
        (config.sourcedDescription.display ||
          concept.description.sourceLabel === 'weco-authority') && (
          <Layout gridSizes={gridSize8(false)}>
            <Space
              className={`${typography('body', 'xl', 'regular')} body-text`}
              $v={{ size: 'sm', properties: ['margin-bottom'] }}
            >
              <SourcedDescription
                description={capitalize(concept.description.text)}
                source={concept.description.sourceLabel}
                href={concept.description.sourceUrl}
              />
            </Space>
          </Layout>
        )}

      <>
        {config.fieldOrArea.display && (
          <RelatedConceptsGroup
            dataGtmTriggerName="field_of_work"
            label={config.fieldOrArea.label || 'Field of work'}
            labelType="inline"
            relatedConcepts={fieldsOfWork}
          />
        )}

        {config.partOf.display && (
          <RelatedConceptsGroup
            label={config.partOf.label || 'Part of'}
            labelType="inline"
            relatedConcepts={narrowerThan}
          />
        )}

        {themePagesAllFields && (
          <>
            <RelatedConceptsGroup
              label="Notable people in this field"
              labelType="heading"
              relatedConcepts={people}
            />
            <RelatedConceptsGroup
              label="Related to"
              labelType="heading"
              relatedConcepts={relatedTo}
            />
            <RelatedConceptsGroup
              label="Broader than"
              labelType="heading"
              relatedConcepts={broaderThan}
            />
          </>
        )}
      </>
    </HeaderColourBand>
  );
};
export default ThemeHeader;
