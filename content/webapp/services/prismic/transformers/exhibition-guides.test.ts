import { ExhibitionGuidesDocument as RawExhibitionGuidesDocument } from '@weco/common/prismicio-types';

import { transformExhibitionGuide } from './exhibition-guides';

const exhibitionGuidesDoc = {
  id: 'Ytk2IREAACcA--2o',
  uid: null,
  url: null,
  type: 'exhibition-guides',
  href: 'https://wellcomecollection.cdn.prismic.io/api/v2/documents/search?ref=https%3A%2F%2Fwellcomecollection.prismic.io%2Fpreviews%2FYuO9txAAACEAjTDB%3AYt_GRREAACcAGS6y%3FwebsitePreviewId%3DWUlQOSMAACMAnEL4&q=%5B%5B%3Ad+%3D+at%28document.id%2C+%22Ytk2IREAACcA--2o%22%29+%5D%5D',
  tags: [],
  first_publication_date: null,
  last_publication_date: null,
  slugs: ['-test----exhibition-guide'],
  linked_documents: [],
  lang: 'en-gb',
  alternate_languages: [],
  data: {
    title: [
      {
        type: 'heading1',
        text: '** Test ** - Exhibition guide',
        spans: [],
      },
    ],
    'related-exhibition': {
      id: 'W300HykAACgAPp9y',
      type: 'exhibitions',
      tags: [],
      lang: 'en-gb',
      slug: 'from-atoms-to-patterns',
      first_publication_date: '2018-09-25T12:12:51+0000',
      last_publication_date: '2018-09-25T12:12:51+0000',
      data: {
        promo: [
          {
            primary: {
              caption: [
                {
                  type: 'paragraph',
                  text: 'This exhibition explored the intriguing creations of the Festival Pattern Group – a unique project at the 1951 Festival of Britain involving X-ray crystallographers, designers and manufacturers. ',
                  spans: [],
                },
              ],
              image: {
                dimensions: {
                  width: 4000,
                  height: 2250,
                },
                alt: 'Photograph of the exhibition From Atoms to Patterns at Wellcome Collection.',
                copyright:
                  'From Atoms to Patterns exhibition  | Richard Hall | Wellcome Collection | | CC-BY-NC | |',
                url: 'https://images.prismic.io/wellcomecollection/19f7c256c3a6dbc0b107cf4eb79a17c4f640cf5b_c0045969.jpg?auto=compress,format',
                '16:9': {
                  dimensions: {
                    width: 3200,
                    height: 1800,
                  },
                  alt: 'Photograph of the exhibition From Atoms to Patterns at Wellcome Collection.',
                  copyright:
                    'From Atoms to Patterns exhibition  | Richard Hall | Wellcome Collection | | CC-BY-NC | |',
                  url: 'https://images.prismic.io/wellcomecollection/d05ebc48b5fdf66c5330af2c709ff99db6ca4b62_c0045969.jpg?auto=compress,format',
                },
                '32:15': {
                  dimensions: {
                    width: 3200,
                    height: 1500,
                  },
                  alt: 'Photograph of the exhibition From Atoms to Patterns at Wellcome Collection.',
                  copyright:
                    'From Atoms to Patterns exhibition  | Richard Hall | Wellcome Collection | | CC-BY-NC | |',
                  url: 'https://images.prismic.io/wellcomecollection/0b109e7132f1c731865f4f45dd05d4f4f63b1a5e_c0045969.jpg?auto=compress,format',
                },
                square: {
                  dimensions: {
                    width: 3200,
                    height: 3200,
                  },
                  alt: 'Photograph of the exhibition From Atoms to Patterns at Wellcome Collection.',
                  copyright:
                    'From Atoms to Patterns exhibition  | Richard Hall | Wellcome Collection | | CC-BY-NC | |',
                  url: 'https://images.prismic.io/wellcomecollection/a5b66ac5f0698e239e356912d9a505d2bb7c83f7_c0045969.jpg?auto=compress,format',
                },
              },
              link: null,
            },
            items: [],
            slice_type: 'editorialImage',
            slice_label: null,
          },
        ],
        title: [
          {
            type: 'heading1',
            text: 'From Atoms to Patterns',
            spans: [],
          },
        ],
      },
      link_type: 'Document',
      isBroken: false,
    },
    components: [
      {
        number: null,
        title: [
          {
            type: 'heading1',
            text: 'Introduction and orientation',
            spans: [],
          },
        ],
        tombstone: [
          {
            type: 'paragraph',
            text: 'Ravi Ravioli, 2007, ',
            spans: [],
          },
        ],
        image: {
          '32:15': {},
          '16:9': {},
          square: {},
        },
        description: [
          {
            type: 'paragraph',
            text: 'This copy will contain the description for the Introduction and orientation.',
            spans: [],
          },
        ],
        'audio-with-description': {
          link_type: 'Media',
        },
        'audio-without-description': {
          link_type: 'Media',
        },
        'bsl-video': {},
        caption: [
          {
            type: 'paragraph',
            text: 'This would be the caption for Introduction and orientation.',
            spans: [],
          },
        ],
        transcript: [
          {
            type: 'paragraph',
            text: 'This would be the transcript for Introduction and orientation.',
            spans: [],
          },
        ],
      },
      {
        number: null,
        title: [
          {
            type: 'heading1',
            text: 'Projection and Fear',
            spans: [],
          },
        ],
        tombstone: [],
        image: {
          '32:15': {},
          '16:9': {},
          square: {},
        },
        description: [
          {
            type: 'paragraph',
            text: 'This copy will contain the description for Project and Fear.',
            spans: [],
          },
        ],
        'audio-with-description': {
          link_type: 'Media',
        },
        'audio-without-description': {
          link_type: 'Media',
        },
        'bsl-video': {},
        caption: [
          {
            type: 'paragraph',
            text: 'This would be the caption for Projection and Fear.',
            spans: [],
          },
        ],
        transcript: [
          {
            type: 'paragraph',
            text: 'This would be the transcript for Projection and Fear.',
            spans: [],
          },
        ],
      },
    ],
  },
};

describe('transformExhibitionGuide', () => {
  it('sets a description on the exhibition guide from the related exhibition', () => {
    const exhibition = transformExhibitionGuide(
      exhibitionGuidesDoc as unknown as RawExhibitionGuidesDocument
    );

    expect(exhibition.relatedExhibition?.description).toBe(
      'This exhibition explored the intriguing creations of the Festival Pattern Group – a unique project at the 1951 Festival of Britain involving X-ray crystallographers, designers and manufacturers.'
    );
  });

  it('returns a set of components', () => {
    const exhibition = transformExhibitionGuide(
      exhibitionGuidesDoc as unknown as RawExhibitionGuidesDocument
    );
    expect(exhibition.components.length).toBe(2);
  });
});
