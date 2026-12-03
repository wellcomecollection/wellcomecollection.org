import NextLink from 'next/link';
import styled from 'styled-components';

import { subjectCategories } from '@weco/common/data/hardcoded-ids';
import { typography } from '@weco/common/utils/classnames';
import { convertImageUri } from '@weco/common/utils/convert-image-uri';
import { dataGtmPropsToAttributes } from '@weco/common/utils/gtm';
import PlainList from '@weco/common/views/components/styled/PlainList';

const SubCategoriesList = styled(PlainList)`
  display: grid;
  grid-template-columns: 1fr 1fr 1fr;
  gap: ${props => props.theme.getSpaceValue('md', 'zero')};

  ${props =>
    props.theme.media('sm')(`
      grid-template-columns: repeat(20, 1fr);
      gap: ${props.theme.getSpaceValue('md', 'sm')};
  `)}

  ${props =>
    props.theme.media('md')`
      grid-template-columns: repeat(12 , 1fr);
  `}

  ${props =>
    props.theme.media('lg')`
      grid-template-columns: repeat(9 , 1fr);
  `}
`;

const ImageContainer = styled.div`
  border-radius: 4px;
  overflow: hidden;
  aspect-ratio: 1 / 1;
  width: 100%;
  margin-bottom: 5px;
`;

const SubjectImage = styled.img`
  object-fit: cover;
  width: 100%;
  height: 100%;
  display: block;
  transition: transform ${props => props.theme.transitionProperties};
`;

const CardListItem = styled.li`
  ${props => props.theme.media('sm')`
    grid-column: auto / span 4;
    
    &:nth-child(6) {
      grid-column-start: 3;
    }
  `}

  ${props => props.theme.media('md')`
    grid-column: auto / span 2;
    
    &:nth-child(7) {
      grid-column-start: 4;
    }
    &:nth-child(6) {
      grid-column-start: inherit;
    }
  `}

  ${props => props.theme.media('lg')`
    grid-column: span 1;
    
    &:nth-child(7) {
      grid-column-start: inherit;
    }
  `}
`;

const CardLink = styled(NextLink)`
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  line-height: 1.3;

  text-decoration: none;
  text-align: center;

  &:hover {
    text-decoration: underline;

    ${SubjectImage} {
      transform: scale(1.04);
    }
  }
`;

const IMAGE_WIDTHS = [120, 240, 360, 480];

// From measuring the cards: about 29% of the window below `sm` (up to 219px),
// 16% to `md`, 14% to `lg`, then the container stops growing at about 120px
const IMAGE_SIZES =
  '(min-width: 1440px) 120px, (min-width: 1024px) 14vw, (min-width: 768px) 17vw, 29vw';

const SubCategoryListItem = ({
  path,
  title,
  image,
  index,
}: {
  path: string;
  title: string;
  image: string;
  index: number;
}) => {
  const basePath = '/collections/subjects';

  return (
    <CardListItem>
      <CardLink
        href={{ pathname: `${basePath}/${path}` }}
        {...dataGtmPropsToAttributes({
          'category-label': 'Subjects',
          label: title,
          'position-in-list': String(index + 1),
        })}
      >
        <ImageContainer>
          <SubjectImage
            src={convertImageUri(image, IMAGE_WIDTHS[1])}
            srcSet={IMAGE_WIDTHS.map(
              width => `${convertImageUri(image, width)} ${width}w`
            ).join(', ')}
            sizes={IMAGE_SIZES}
            alt=""
          />
        </ImageContainer>
        <span className={typography('body', 'md', 'strong')}>{title}</span>
      </CardLink>
    </CardListItem>
  );
};

const SubjectsMenu = () => {
  return (
    <nav aria-label="Subject sub-categories">
      <SubCategoriesList data-component="thematic-subjects-menu">
        {subjectCategories.map(({ path, title, image }, index) => (
          <SubCategoryListItem
            key={path}
            path={path}
            title={title}
            image={image}
            index={index}
          />
        ))}
      </SubCategoriesList>
    </nav>
  );
};

export default SubjectsMenu;
