import { test as base, expect } from './helpers/analytics-blocking';
import { concept } from './helpers/contexts';
import { urlWithParams } from './helpers/utils';
import { ConceptPage } from './pages/concept';

const test = base.extend<{
  armyPage: ConceptPage;
  mohPage: ConceptPage;
  paintingsPage: ConceptPage;
  thackrahPage: ConceptPage;
}>({
  armyPage: async ({ context, page }, use) => {
    // Chosen because there are works both about and by this organisation
    await concept('ck4h8gj9', context, page);
    const armyPage = new ConceptPage(page, 'organisation');
    await use(armyPage);
  },

  mohPage: async ({ context, page }, use) => {
    // A Genre with both works and images using it, but nothing about it.
    await concept('rasp7aye', context, page);
    const mohPage = new ConceptPage(page, 'type/technique');
    await use(mohPage);
  },

  paintingsPage: async ({ context, page }, use) => {
    // A Genre chosen because it has works and images both about and using the technique
    await concept('xfgyamy4', context, page);
    const paintingsPage = new ConceptPage(page, 'type/technique');
    await use(paintingsPage);
  },

  thackrahPage: async ({ context, page }, use) => {
    // Chosen because there are works both about and by this person,
    // and his label is punctuated in such a way that would break the page if
    // it is not escaped properly in the API calls.
    await concept('qad4wpqg', context, page);
    const thackrahPage = new ConceptPage(page, 'person');
    await use(thackrahPage);
  },
});

test.describe('(1) | navigating to/from a work page from a concept page', () => {
  test('the concept -> work -> concept journey with the browser back button', async ({
    armyPage,
  }) => {
    // Click on the first work in the "works by" section
    await armyPage.worksByTabPanel.getByRole('listitem').first().click();

    // The work page should be visible
    await expect(armyPage.page).toHaveURL(/\/works\//);

    // Click the browser back button
    await armyPage.page.goBack();

    // The concept page should be visible again
    await expect(armyPage.page).toHaveURL(/\/concepts\//);

    // Check something we know should exist on the concept page is visible
    // (we have had instances of the URL being correct but displaying the wrong content)
    await expect(armyPage.worksAboutTab).toBeVisible();
  });
});

test.describe('(2) | a Concept representing an Agent with no Images', () => {
  test('only has works tabs', async ({ thackrahPage }) => {
    // It has two tabs for works
    await expect(thackrahPage.worksFeaturingTab).toBeVisible();
    await expect(thackrahPage.worksByTab).toBeVisible();

    // and has no images tabs
    await expect(thackrahPage.imagesTabGroup).not.toBeAttached();

    // The "works by" panel should be visible initially
    await expect(thackrahPage.worksByTabPanel).toBeVisible();

    // Live data is used in this test, so the actual number is not guaranteed
    // to remain stable. Hence asserting that it is not zero.
    await expect(
      thackrahPage.worksByTabPanel.getByRole('listitem')
    ).not.toHaveCount(0);

    // The "works about" panel is not expected to be seen ...
    await expect(thackrahPage.worksFeaturingTabPanel).not.toBeVisible();

    // Until the "works about" tab is clicked
    await thackrahPage.worksFeaturingTab.click();

    // The works about panel is expected to contain a list of works about the concept (spookily enough)
    // This list is expected to be populated.
    await expect(
      thackrahPage.worksFeaturingTabPanel.getByRole('listitem')
    ).not.toHaveCount(0);
  });
});

test.describe('(3) | a Concept representing an Agent with Works and Images both about and by them', () => {
  test('has both works and image sections grouped into "by" and "about" sections', async ({
    armyPage,
  }) => {
    // It has two tabs (works)
    await expect(armyPage.worksAboutTab).toBeVisible();
    await expect(armyPage.worksByTab).toBeVisible();

    // It has an images section
    await expect(armyPage.imagesSection).toBeVisible();

    // The "works by" and "images by" panels should be visible initially
    await expect(armyPage.worksByTabPanel).toBeVisible();
    await expect(
      armyPage.worksByTabPanel.getByRole('listitem')
    ).not.toHaveCount(0);

    // It has links to filtered searches
    await armyPage.worksAboutTab.click();
    await expect(armyPage.allWorksLink).toHaveAttribute(
      'href',
      urlWithParams('/search/works', {
        'subjects.label': '"British Army"',
      })
    );

    await armyPage.worksByTab.click();
    await expect(armyPage.allWorksLink).toHaveAttribute(
      'href',
      urlWithParams('/search/works', {
        'contributors.agent.label': '"British Army"',
      })
    );

    // It has links to all images by
    await expect(armyPage.allImagesByLink).toHaveAttribute(
      'href',
      urlWithParams('/search/images', {
        'source.contributors.agent.label': '"British Army"',
      })
    );

    // ...and images about
    await expect(armyPage.allImagesAboutLink).toHaveAttribute(
      'href',
      urlWithParams('/search/images', {
        'source.subjects.label': '"British Army"',
      })
    );
  });
});

test.describe('(4) | a Concept representing a Genre with works and images both about and using them', () => {
  test('has both works and image sections, each with about and using tabs', async ({
    paintingsPage,
  }) => {
    const title = encodeURIComponent('"Paintings"');

    // It has two tabs (works)
    await expect(paintingsPage.worksAboutTab).toBeVisible();
    await expect(paintingsPage.worksInTab).toBeVisible();

    // It has images
    await expect(paintingsPage.imagesSection).toBeVisible();

    // The "works in" panel should be visible initially
    await expect(paintingsPage.worksInTabPanel).toBeVisible();
    await expect(
      paintingsPage.worksInTabPanel.getByRole('listitem')
    ).not.toHaveCount(0);

    // It has links to filtered searches
    await paintingsPage.worksInTab.click();
    await expect(paintingsPage.allWorksLink).toHaveAttribute(
      'href',
      `/search/works?genres.label=${title}`
    );

    await paintingsPage.worksAboutTab.click();
    await expect(paintingsPage.allWorksLink).toHaveAttribute(
      'href',
      `/search/works?subjects.label=${title}`
    );

    await expect(paintingsPage.allImagesInLink).toHaveAttribute(
      'href',
      `/search/images?source.genres.label=${title}`
    );

    await expect(paintingsPage.allImagesAboutLink).toHaveAttribute(
      'href',
      `/search/images?source.subjects.label=${title}`
    );
  });
});

test.describe('(5) | a Concept representing a Genre that is only used as a genre for both works and images', () => {
  test('has both works and image sections showing records in that genre', async ({
    mohPage,
  }) => {
    // Both images and works sections exist
    await expect(mohPage.imagesSection).toBeVisible();
    await expect(mohPage.worksSection).toBeVisible();

    // There are no tabs, because there is only one group
    await expect(mohPage.worksAboutTab).not.toBeVisible();
    await expect(mohPage.worksInTab).not.toBeVisible();

    // It has links to filtered searches
    await expect(mohPage.allWorksLink).toHaveAttribute(
      'href',
      urlWithParams('/search/works', {
        'genres.label': '"Medical Officer of Health (MOH) reports"',
      })
    );

    await expect(mohPage.allImagesInLink).toHaveAttribute(
      'href',
      urlWithParams('/search/images', {
        'source.genres.label': '"Medical Officer of Health (MOH) reports"',
      })
    );
  });
});

test.describe('(6) | opening an image on a Concept page', () => {
  test('an image can be opened, closed and opened again', async ({
    armyPage,
    page,
  }) => {
    const image = armyPage.imagesSection
      .getByTitle('Open modal window')
      .first();
    const closeButton = page.getByTestId('close-modal-button');

    await image.click();
    await expect(closeButton).toBeVisible();

    await closeButton.click();
    await expect(closeButton).toBeHidden();

    // The same image, which used to do nothing the second time
    await image.click();
    await expect(closeButton).toBeVisible();
  });
});
