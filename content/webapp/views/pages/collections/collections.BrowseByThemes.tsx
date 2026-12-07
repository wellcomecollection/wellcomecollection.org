import { FunctionComponent, useState } from 'react';

import { prismicPageIds } from '@weco/common/data/hardcoded-ids';
import { ThemeCardsListSlice as RawThemeCardsListSlice } from '@weco/common/prismicio-types';
import {
  useFeatureFlags,
  usePhasedFlags,
} from '@weco/common/server-data/Context';
import { dasherize, pluralize } from '@weco/common/utils/grammar';
import {
  ContaineredLayout,
  gridSize12,
} from '@weco/common/views/components/Layout';
import { SizeMap } from '@weco/common/views/components/styled/Grid';
import Space from '@weco/common/views/components/styled/Space';
import { transformThemeCardsList } from '@weco/content/services/prismic/transformers/body';
import MoreLink from '@weco/content/views/components/MoreLink';
import SelectableTags from '@weco/content/views/components/SelectableTags';
import ThemeCardsList from '@weco/content/views/components/ThemeCardsList';
import { phaseIsAtLeast } from '@weco/toggles';

type BrowseByThemeProps = {
  gridSizes: SizeMap;
  themeCardsListSlices: RawThemeCardsListSlice[];
};

// Categories that have dedicated browse pages
const BrowsableThemeCategories = [
  'People and organisations',
  'Subjects',
  'Types and techniques',
] as const;
type BrowsableThemeCategoriesType = (typeof BrowsableThemeCategories)[number];

// All valid theme categories (includes 'Featured' which doesn't have a browse page)
const ValidThemeCategories = ['Featured', ...BrowsableThemeCategories] as const;
type ValidThemeCategoriesType = (typeof ValidThemeCategories)[number];

const isBrowsableCategory = (
  value?: string
): value is BrowsableThemeCategoriesType =>
  value !== undefined &&
  BrowsableThemeCategories.includes(value as BrowsableThemeCategoriesType);

const isValidThemeCategory = (
  value?: string
): value is ValidThemeCategoriesType =>
  value !== undefined &&
  ValidThemeCategories.includes(value as ValidThemeCategoriesType);

// Check if a transformed slice is valid with a valid title and concept IDs
const isValidThemeCardSlice = (
  slice: ReturnType<typeof transformThemeCardsList>
): slice is ReturnType<typeof transformThemeCardsList> & {
  value: { title: ValidThemeCategoriesType };
} =>
  isValidThemeCategory(slice.value.title) &&
  Array.isArray(slice.value.conceptIds) &&
  slice.value.conceptIds.length > 0;

// Check if there are any valid theme cards list slices
// with valid titles and concept IDs
export function hasValidThemeCardSlices(
  slices: RawThemeCardsListSlice[]
): boolean {
  return slices.map(transformThemeCardsList).some(isValidThemeCardSlice);
}

const BrowseByThemes: FunctionComponent<BrowseByThemeProps> = ({
  gridSizes,
  themeCardsListSlices,
}) => {
  const { thematicBrowsingPhases } = usePhasedFlags();
  const showThematicBrowsing = phaseIsAtLeast(
    thematicBrowsingPhases,
    'categoryPages'
  );
  const { showFeaturedThemes } = useFeatureFlags();

  // Transform slices but ensure we only keep valid ones (valid title + concept IDs)
  const transformedThemeCardsListSlices = themeCardsListSlices
    .map(transformThemeCardsList)
    .filter(isValidThemeCardSlice)
    .filter(slice => showFeaturedThemes || slice.value.title !== 'Featured');

  const initialSlice = transformedThemeCardsListSlices[0];

  const [conceptIds, setConceptIds] = useState<string[]>(
    initialSlice?.value.conceptIds || []
  );
  const [selectedCategoryLabel, setSelectedCategoryLabel] = useState<string>(
    initialSlice?.value.title || 'Featured'
  );
  const [announcement, setAnnouncement] = useState('');

  if (transformedThemeCardsListSlices.length === 0) return null;

  const handleCategoryChange = (clickedCategory: string[]) => {
    const category = transformedThemeCardsListSlices.find(
      cat => cat.value.title === clickedCategory[0]
    );

    if (category) {
      setSelectedCategoryLabel(category.value.title);
      setConceptIds(category.value.conceptIds);
    }
  };

  const handleConceptsFetched = ({ count }: { count: number }) => {
    setAnnouncement(
      `Showing ${count} ${selectedCategoryLabel.toLowerCase()} ${pluralize(count, 'theme')}`
    );
  };

  const tagData = transformedThemeCardsListSlices.map(category => ({
    id: category.value.title,
    label: category.value.title,
    dataGtmProps: {
      trigger: 'selectable_tag',
      label: category.value.title,
    },
  }));

  const selectedCategoryPosition =
    transformedThemeCardsListSlices.findIndex(
      cat => cat.value.title === selectedCategoryLabel
    ) + 1;

  return (
    <Space
      $v={{ size: 'sm', properties: ['margin-bottom'] }}
      data-component="BrowseByThemes"
    >
      <ContaineredLayout gridSizes={gridSize12()}>
        <Space $v={{ size: 'sm', properties: ['margin-bottom'] }}>
          <div className="visually-hidden" aria-live="polite">
            {announcement}
          </div>

          <SelectableTags tags={tagData} onChange={handleCategoryChange} />
        </Space>
      </ContaineredLayout>

      <ThemeCardsList
        conceptIds={conceptIds}
        gridSizes={gridSizes}
        dataGtmProps={{
          'category-label': selectedCategoryLabel,
          'category-position-in-list': `${selectedCategoryPosition}`,
        }}
        onConceptsFetched={handleConceptsFetched}
        useShim
      />

      {showThematicBrowsing && isBrowsableCategory(selectedCategoryLabel) && (
        <ContaineredLayout gridSizes={gridSize12()}>
          <Space $v={{ size: 'md', properties: ['margin-top'] }}>
            <MoreLink
              name={`Browse more ${selectedCategoryLabel.toLowerCase()}`}
              url={`${prismicPageIds.collections}/${dasherize(selectedCategoryLabel)}`}
            />
          </Space>
        </ContaineredLayout>
      )}
    </Space>
  );
};

export default BrowseByThemes;
