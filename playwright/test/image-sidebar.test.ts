import { BrowserContext, Locator, Page } from '@playwright/test';

import { expect, test } from './helpers/analytics-blocking';
import { isMobile, search } from './helpers/contexts';
import { openFilterDropdown, searchQuerySubmitAndWait } from './helpers/search';
import { baseUrl } from './helpers/utils';

// Acceptance criteria from https://github.com/wellcomecollection/wellcomecollection.org/issues/13529
//
// These run with the imageSidebarPhases toggle at Phase 1, apart from the
// resizing ones, which are Phase 2, and moving to the next and previous image
// (#13536, and with the arrow keys #13874), which are Phase 3. A test marked
// `fixme` covers a criterion a later PR delivers; take the `fixme` off in
// that PR.
test.describe.configure({ mode: 'parallel' });

type ImageSidebarPhase = 'phase1' | 'phase2' | 'phase3';

const enableImageSidebar = (
  context: BrowserContext,
  phase: ImageSidebarPhase = 'phase1'
) =>
  context.addCookies([
    {
      name: 'toggle_imageSidebarPhases',
      value: phase,
      path: '/',
      domain: new URL(baseUrl).hostname,
    },
  ]);

const resultsGrid = (page: Page) =>
  page.getByTestId('image-search-results-container');

// The nth image in the results, counting from 1
const thumbnail = (page: Page, nthChild: number) =>
  resultsGrid(page)
    .getByRole('link')
    .nth(nthChild - 1);

// Each thumbnail's title, from its heading (masonry grid) or its alt text.
// Empty where the title has display markup in it (<i>, <sup>), as the sidebar
// shows that formatted, so it wouldn't match.
const plainThumbnailTitles = async (page: Page) => {
  const links = await resultsGrid(page).getByRole('link').all();
  return Promise.all(
    links.map(async link => {
      const heading = link.getByRole('heading');
      const text = (await heading.count())
        ? await heading.evaluate(h =>
            // The title's own wrapper, plus any markup inside it
            h.querySelectorAll('*').length > 1 ? '' : (h.textContent ?? '')
          )
        : await link.getByRole('img').evaluate(img => {
            const alt = img.getAttribute('alt') ?? '';
            return alt.includes('<') ? '' : alt;
          });
      return text.replace(/\s+/g, ' ').trim();
    })
  );
};

// Something inside the element has focus
const expectFocusInside = (element: Locator) =>
  expect(element.locator(':focus')).toHaveCount(1);

// The region that holds the close button; its name differs between versions
// (labelled by the image's title, then "Image details"), so it isn't used
const sidebar = (page: Page) =>
  page
    .getByRole('region')
    .filter({ has: page.getByRole('button', { name: 'Close image details' }) });

const closeButton = (page: Page) =>
  sidebar(page).getByRole('button', { name: 'Close image details' });

const announcement = (page: Page) =>
  page.getByTestId('image-sidebar-announcement');

const resizeHandle = (page: Page) =>
  page.getByRole('separator', { name: 'Resize image details' });

const searchImages = async (
  query: string,
  context: BrowserContext,
  page: Page,
  phase?: ImageSidebarPhase
) => {
  await enableImageSidebar(context, phase);
  await search(context, page, 'images');
  await searchQuerySubmitAndWait(query, page);
};

const openSidebar = async (nthChild: number, page: Page) => {
  await thumbnail(page, nthChild).click();
  await expect(sidebar(page)).toBeVisible();
};

// An image with a contributor and visually similar images, also used in
// search-images.test.ts. The content test below checks that record's details
// from the live catalogue, so it follows any edit to it.
const imageWithContributor = 'fcmwqd5u';

// The sidebar sits beside the grid on desktop; on small screens it becomes a
// layer over the grid, which is covered separately at the end.
test.describe('Desktop', () => {
  test.beforeEach(({ page }) => {
    test.skip(isMobile(page), 'Desktop layout');
  });

  test.describe('Opening the sidebar', () => {
    test('clicking an image opens a sidebar to the right of the grid, which stays visible', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);

      const grid = await resultsGrid(page).boundingBox();
      const pane = await sidebar(page).boundingBox();
      expect(grid).not.toBeNull();
      expect(pane).not.toBeNull();

      // Beside the grid, not on top of it (allowing a pixel of rounding)
      expect(pane!.x).toBeGreaterThanOrEqual(grid!.x + grid!.width - 1);
      await expect(resultsGrid(page)).toBeVisible();
    });

    test('the selected thumbnail shows it is the one open in the sidebar', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);

      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
      await expect(thumbnail(page, 2)).not.toHaveAttribute('aria-current');
    });

    test('with the toggle off, clicking an image opens the modal, not the sidebar', async ({
      page,
      context,
    }) => {
      await search(context, page, 'images');
      await searchQuerySubmitAndWait(imageWithContributor, page);

      // Once Phase 1 is public there's no way to turn the sidebar off, so
      // there's no modal to check. Remove this test once we've moved
      // permanently to the sidebar.
      test.skip(
        (await thumbnail(page, 1).getAttribute('title')) ===
          'Open image details',
        'imageSidebarPhases is public, so there is no modal'
      );

      await expect(thumbnail(page, 1)).toHaveAttribute(
        'title',
        'Open modal window'
      );
      await thumbnail(page, 1).click();

      await expect(page.getByTestId('image-modal')).toBeVisible();
      await expect(sidebar(page)).toHaveCount(0);
    });

    test('thumbnails say they open the image details, not a modal', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);

      await expect(thumbnail(page, 1)).toHaveAttribute(
        'title',
        'Open image details'
      );
    });
  });

  test.describe('Sidebar content', () => {
    test('shows what the modal shows: title, contributor, licence, link to the viewer and visually similar images', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);

      const pane = sidebar(page);
      await expect(
        pane.getByRole('heading', { name: 'Dr. Darwin.' })
      ).toBeVisible();
      await expect(pane).toContainText('Fortey, W. S. (William Samuel)');
      await expect(pane).toContainText('Licence:');
      await expect(
        pane.getByRole('link', { name: 'View expanded image' })
      ).toBeVisible();
      await expect(
        pane.getByRole('heading', { name: 'Visually similar images' })
      ).toBeVisible();
    });

    test('images without contributors still show a title', async ({
      page,
      context,
    }) => {
      await searchImages('kd9h6gr3', context, page);
      await openSidebar(1, page);

      await expect(
        sidebar(page).getByText('Fish. Watercolour drawing.')
      ).toBeVisible();
    });

    test('clicking a different image while the sidebar is open updates it', async ({
      page,
      context,
    }) => {
      await searchImages('art of science', context, page);

      // Two images with different plain titles, so the heading shows which is open
      const titles = await plainThumbnailTitles(page);
      const first = titles.findIndex(Boolean);
      const other = titles.findIndex(title => title && title !== titles[first]);
      expect(
        first,
        'expected an image with a plain title'
      ).toBeGreaterThanOrEqual(0);
      expect(
        other,
        'expected two images with different titles'
      ).toBeGreaterThan(first);

      await openSidebar(first + 1, page);
      const heading = sidebar(page).getByRole('heading', { level: 2 });
      await expect(heading).toHaveText(titles[first]);

      await thumbnail(page, other + 1).click();

      // Still one open sidebar, now showing the other image
      await expect(sidebar(page)).toHaveCount(1);
      await expect(heading).toHaveText(titles[other]);
      await expect(thumbnail(page, other + 1)).toHaveAttribute(
        'aria-current',
        'true'
      );
      await expect(thumbnail(page, first + 1)).not.toHaveAttribute(
        'aria-current'
      );

      // Choosing another image moves focus into the sidebar again
      await expectFocusInside(sidebar(page));

      // Choosing the image that's open closes it
      await thumbnail(page, other + 1).click();
      await expect(sidebar(page)).toHaveCount(0);

      // Back goes through the images in the order they were viewed, then to the
      // results without an image
      await page.goBack();
      await expect(heading).toHaveText(titles[other]);
      await page.goBack();
      await expect(heading).toHaveText(titles[first]);
      await page.goBack();
      await expect(sidebar(page)).toHaveCount(0);
      expect(page.url()).not.toContain('#');

      // And Forward goes through them again, as going Back mustn't have added an
      // entry that cuts them off
      await page.goForward();
      await expect(heading).toHaveText(titles[first]);
      await page.goForward();
      await expect(heading).toHaveText(titles[other]);
      await page.goForward();
      await expect(sidebar(page)).toHaveCount(0);
    });

    test('the sidebar stays open on the same image when going to the next page of results', async ({
      page,
      context,
    }) => {
      await searchImages('art of science', context, page);
      const titles = await plainThumbnailTitles(page);
      const first = titles.findIndex(Boolean);
      expect(
        first,
        'expected an image with a plain title'
      ).toBeGreaterThanOrEqual(0);

      await openSidebar(first + 1, page);
      const heading = sidebar(page).getByRole('heading', { level: 2 });
      await expect(heading).toHaveText(titles[first]);

      await page.getByRole('link', { name: 'Next (page 2)' }).first().click();
      await expect(page).toHaveURL(/page=2/);

      await expect(sidebar(page)).toHaveCount(1);
      await expect(heading).toHaveText(titles[first]);
      await expect(page).toHaveURL(/page=2.*#\w+/);

      // It stays open going Back to the first page and Forward again, once each
      // page has loaded
      await page.goBack();
      await expect(page.getByTestId('current-page').first()).toHaveText('1');
      await page.waitForLoadState('networkidle');
      await expect(heading).toHaveText(titles[first]);
      await expect(page).toHaveURL(/#\w+/);
      await page.goForward();
      await expect(page.getByTestId('current-page').first()).toHaveText('2');
      await page.waitForLoadState('networkidle');
      await expect(heading).toHaveText(titles[first]);
      await expect(page).toHaveURL(/page=2.*#\w+/);
    });

    test('the sidebar closes when the sort changes', async ({
      page,
      context,
    }) => {
      await searchImages('art of science', context, page);
      await openSidebar(1, page);

      await page.getByRole('combobox', { name: /sort/i }).selectOption({
        index: 1,
      });
      await expect(page).toHaveURL(/sort=/);

      await expect(sidebar(page)).toHaveCount(0);
    });

    test('clicking a visually similar image selects it and records the click', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);
      const firstImage = new URL(page.url()).hash;
      const heading = sidebar(page).getByRole('heading', { level: 2 });
      await expect(heading).toBeVisible();
      const firstTitle = await heading.textContent();

      await sidebar(page)
        .getByRole('heading', { name: 'Visually similar images' })
        .waitFor();
      await sidebar(page).getByRole('list').getByRole('button').first().click();

      await expect.poll(() => new URL(page.url()).hash).not.toBe(firstImage);

      // The sidebar re-renders for the new image, which replaces the button that
      // was pressed, so focus goes to the close button and isn't lost
      await expect(heading).not.toHaveText(firstTitle!);
      await expect(closeButton(page)).toBeFocused();

      // The page pushes this to the dataLayer itself, so it's there even with GTM blocked
      const events = await page.evaluate(
        () =>
          (window as unknown as { dataLayer: { event?: string }[] }).dataLayer
      );
      expect(events.some(e => e.event === 'visually_similar_image_click')).toBe(
        true
      );

      // It isn't one of the results, so none of them is marked as open, and
      // closing goes back to the first image's thumbnail
      const similarImageId = new URL(page.url()).hash.slice(1);
      await expect(page.locator(`a[id="${similarImageId}"]`)).toHaveCount(0);
      await expect(resultsGrid(page).locator('[aria-current]')).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(thumbnail(page, 1)).toBeFocused();
    });
  });

  test.describe('Closing the sidebar', () => {
    test('the close button closes it and gives the grid its width back', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);
      const widthWithSidebar = (await resultsGrid(page).boundingBox())!.width;

      await sidebar(page)
        .getByRole('button', { name: 'Close image details' })
        .click();

      await expect(sidebar(page)).toHaveCount(0);
      await expect(resultsGrid(page).locator('[aria-current]')).toHaveCount(0);
      await expect
        .poll(async () => (await resultsGrid(page).boundingBox())!.width)
        .toBeGreaterThan(widthWithSidebar);
    });

    test('Escape closes it', async ({ page, context }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);

      await page.keyboard.press('Escape');

      await expect(sidebar(page)).toHaveCount(0);
    });

    test('Escape in a filters dropdown only closes the dropdown, not the sidebar', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);

      const licences = page.getByRole('button', { name: 'Licences' });
      await openFilterDropdown('Licences', page);
      await expect(licences).toHaveAttribute('aria-expanded', 'true');

      await page.keyboard.press('Escape');

      await expect(licences).toHaveAttribute('aria-expanded', 'false');
      await expect(sidebar(page)).toBeVisible();
    });
  });

  // Acceptance criteria from https://github.com/wellcomecollection/wellcomecollection.org/issues/13537
  test.describe('Resizing the sidebar', () => {
    const width = async (locator: Locator) =>
      (await locator.boundingBox())!.width;

    test('dragging the handle resizes the sidebar and the grid', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page, 'phase2');
      await openSidebar(1, page);
      const sidebarBefore = await width(sidebar(page));
      const gridBefore = await width(resultsGrid(page));

      // Once it's slid in, so the handle is where it stays
      await expect(sidebar(page)).toHaveCSS('transform', 'none');

      const handle = (await resizeHandle(page).boundingBox())!;
      const x = handle.x + handle.width / 2;
      const y = handle.y + 50;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x - 100, y, { steps: 5 });
      await page.mouse.up();

      // The sidebar's edge follows the pointer (allowing a pixel of rounding)
      await expect
        .poll(async () =>
          Math.abs((await width(sidebar(page))) - (sidebarBefore + 100))
        )
        .toBeLessThanOrEqual(1);
      expect(await width(resultsGrid(page))).toBeLessThan(gridBefore);

      // One event for the whole drag, pushed by the page itself, so it's there
      // even with GTM blocked
      const events = await page.evaluate(() =>
        (
          window as unknown as {
            dataLayer: {
              event?: string;
              resize_method?: string;
              resize_direction?: string;
              width?: number;
            }[];
          }
        ).dataLayer.filter(event => event.event === 'sidebar_resize')
      );
      expect(events).toHaveLength(1);
      expect(events[0].resize_method).toBe('drag');
      expect(events[0].resize_direction).toBe('increase');
      expect(events[0].width).toBeGreaterThan(6);
    });

    test('keeps the chosen width when the window is too narrow for it', async ({
      page,
      context,
    }) => {
      await page.setViewportSize({ width: 1400, height: 900 });
      await searchImages(imageWithContributor, context, page, 'phase2');
      await openSidebar(1, page);
      await resizeHandle(page).focus();
      await page.keyboard.press('End');
      await expect(resizeHandle(page)).toHaveAttribute('aria-valuenow', '9');

      // Remeasuring is debounced, so these wait for it
      await page.setViewportSize({ width: 768, height: 900 });
      await expect
        .poll(async () =>
          Number(await resizeHandle(page).getAttribute('aria-valuenow'))
        )
        .toBeLessThan(9);

      await page.setViewportSize({ width: 1400, height: 900 });
      await expect(resizeHandle(page)).toHaveAttribute('aria-valuenow', '9');
    });

    test('Shift+Tab from the sidebar passes the handle, then goes to the selected thumbnail', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page, 'phase2');

      await thumbnail(page, 1).focus();
      await page.keyboard.press('Enter');
      await expect(sidebar(page)).toBeVisible();
      await expectFocusInside(sidebar(page));

      await page.keyboard.press('Shift+Tab');
      await expect(resizeHandle(page)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(thumbnail(page, 1)).toBeFocused();
    });
  });

  test.describe('Moving to the next and previous image', () => {
    const previousButton = (page: Page) =>
      sidebar(page).getByRole('button', { name: 'Previous image' });
    const nextButton = (page: Page) =>
      sidebar(page).getByRole('button', { name: 'Next image' });

    test('the Next and Previous buttons move through the results in order, moving the highlight with them', async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');
      await openSidebar(1, page);

      await nextButton(page).click();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await expect(thumbnail(page, 1)).not.toHaveAttribute('aria-current');
      await expect(page).toHaveURL(
        new RegExp(`#${await thumbnail(page, 2).getAttribute('id')}$`)
      );
      await expect(nextButton(page)).toBeFocused();

      await previousButton(page).click();
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
      await expect(previousButton(page)).toBeFocused();
    });

    // A search with one page of results, so the last image is the last result
    test('Previous is disabled on the first result, and Next on the last', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page, 'phase3');
      await openSidebar(1, page);
      await expect(previousButton(page)).toHaveAttribute(
        'aria-disabled',
        'true'
      );

      // Clicking it does nothing. It's aria-disabled, which Playwright won't
      // click without forcing it, and forcing skips waiting for the sidebar to
      // finish sliding in, so that's waited for first.
      await expect(sidebar(page)).toHaveCSS('transform', 'none');
      await previousButton(page).click({ force: true });
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');

      const count = await resultsGrid(page).getByRole('link').count();
      await openSidebar(count, page);
      await expect(nextButton(page)).toHaveAttribute('aria-disabled', 'true');
      await expect(previousButton(page)).toHaveAttribute(
        'aria-disabled',
        'false'
      );
    });

    test('the grid scrolls to keep the selected thumbnail in view', async ({
      page,
      context,
    }) => {
      await page.setViewportSize({ width: 1400, height: 700 });
      await searchImages('cats', context, page, 'phase3');
      await openSidebar(1, page);

      for (let n = 2; n <= 10; n++) {
        await nextButton(page).click();
        await expect(thumbnail(page, n)).toHaveAttribute(
          'aria-current',
          'true'
        );
        await expect(thumbnail(page, n)).toBeInViewport();
      }
    });

    test('each step is its own browser history entry, so Back and Forward go through the images one at a time', async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');
      await openSidebar(1, page);
      await nextButton(page).click();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await nextButton(page).click();
      await expect(thumbnail(page, 3)).toHaveAttribute('aria-current', 'true');

      // Back through each image stepped through, then out to the results
      await page.goBack();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await page.goBack();
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
      await page.goBack();
      await expect(sidebar(page)).toHaveCount(0);
      expect(page.url()).not.toContain('#');

      // And Forward through them again, as going Back mustn't have added an
      // entry that cuts them off
      await page.goForward();
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
      await page.goForward();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await page.goForward();
      await expect(thumbnail(page, 3)).toHaveAttribute('aria-current', 'true');
    });

    test("the browser's Back and Forward announce each image they land on", async ({
      page,
      context,
    }) => {
      type WithAnnounced = Window & { announced: string[] };

      await searchImages('cats', context, page, 'phase3');

      // Counted rather than compared, as neighbouring images can share a title
      await announcement(page).evaluate(region => {
        (window as unknown as WithAnnounced).announced = [];
        new MutationObserver(() => {
          if (region.textContent) {
            (window as unknown as WithAnnounced).announced.push(
              region.textContent
            );
          }
        }).observe(region, {
          childList: true,
          subtree: true,
          characterData: true,
        });
      });
      const announced = () =>
        page.evaluate(() => (window as unknown as WithAnnounced).announced);
      const expectAnnouncements = (count: number) =>
        expect.poll(async () => (await announced()).length).toBe(count);

      await openSidebar(1, page);

      // Picking announces nothing; waits past the announcement delay
      await page.waitForTimeout(1000);
      expect(await announced()).toEqual([]);

      await nextButton(page).click();
      await expectAnnouncements(1);
      await nextButton(page).click();
      await expectAnnouncements(2);

      await page.goBack();
      await expectAnnouncements(3);
      await page.goBack();
      await expectAnnouncements(4);
      await page.goForward();
      await expectAnnouncements(5);

      const [second, , backToSecond, , forwardToSecond] = await announced();
      expect(backToSecond).toBe(second);
      expect(forwardToSecond).toBe(second);
    });

    test("the browser's Back and Forward leave focus where it was, as the sidebar's Next and Previous do", async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');
      await openSidebar(1, page);
      await nextButton(page).click();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await expect(nextButton(page)).toBeFocused();

      await page.goBack();
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
      await expect(nextButton(page)).toBeFocused();

      await page.goForward();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await expect(nextButton(page)).toBeFocused();
    });

    test('each step records which image was stepped to', async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');
      await openSidebar(1, page);

      await nextButton(page).click();
      await expect(thumbnail(page, 2)).toHaveAttribute('aria-current', 'true');
      await page.keyboard.press('ArrowLeft');
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');

      // Not recorded at the start of the results, where there's nothing to
      // step to
      await page.keyboard.press('ArrowLeft');

      // The page pushes these to the dataLayer itself, so they're there even
      // with GTM blocked
      const events = await page.evaluate(() =>
        (
          (window as unknown as { dataLayer?: Record<string, unknown>[] })
            .dataLayer ?? []
        ).filter(
          ({ event }) =>
            event === 'sidebar_next_image' || event === 'sidebar_previous_image'
        )
      );
      const href = await thumbnail(page, 2).getAttribute('href');
      const workId = href?.match(/works\/([^/]+)\/images/)?.[1];
      expect(events).toEqual([
        {
          event: 'sidebar_next_image',
          work_id: workId,
          image_id: await thumbnail(page, 2).getAttribute('id'),
          query: 'cats',
          position_in_list: 2,
        },
        expect.objectContaining({
          event: 'sidebar_previous_image',
          position_in_list: 1,
        }),
      ]);
    });

    test('Shift+Tab from the close button goes through the Next and Previous buttons and the handle to the selected thumbnail', async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');

      await thumbnail(page, 1).focus();
      await page.keyboard.press('Enter');
      await expect(closeButton(page)).toBeFocused();

      await page.keyboard.press('Shift+Tab');
      await expect(nextButton(page)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(previousButton(page)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(resizeHandle(page)).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(thumbnail(page, 1)).toBeFocused();
    });

    test("the sidebar's Next button on the last image of a page of results opens the first image of the next page, and Previous returns to the last image of the page before", async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');
      const currentPage = page.getByTestId('current-page').first();
      const count = await resultsGrid(page).getByRole('link').count();
      await openSidebar(count, page);

      await nextButton(page).click();
      await expect(currentPage).toHaveText('2');
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
      await expect(page).toHaveURL(
        new RegExp(`page=2.*#${await thumbnail(page, 1).getAttribute('id')}$`)
      );
      await expect(nextButton(page)).toBeFocused();

      await previousButton(page).click();
      await expect(currentPage).toHaveText('1');
      await expect(thumbnail(page, count)).toHaveAttribute(
        'aria-current',
        'true'
      );
      await expect(previousButton(page)).toBeFocused();

      // The sidebar's controls stay on screen, with the thumbnail in view.
      // Tidying `?page=1` out of the URL used to scroll the page a moment
      // later, taking the controls off screen, so this gives it time to.
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(1000);
      await expect(page).not.toHaveURL(/page=1/);
      await expect(previousButton(page)).toBeInViewport();
      await expect(thumbnail(page, count)).toBeInViewport();
    });

    test('Back after crossing a page of results returns to the last image of the page before', async ({
      page,
      context,
    }) => {
      await searchImages('cats', context, page, 'phase3');
      const currentPage = page.getByTestId('current-page').first();
      const count = await resultsGrid(page).getByRole('link').count();
      await openSidebar(count, page);

      await nextButton(page).click();
      await expect(currentPage).toHaveText('2');
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');

      // Crossing a page of results is a full navigation rather than a change
      // of hash, so Back and Forward reload the results either side
      await page.goBack();
      await expect(currentPage).toHaveText('1');
      await page.waitForLoadState('networkidle');
      await expect(thumbnail(page, count)).toHaveAttribute(
        'aria-current',
        'true'
      );

      await page.goForward();
      await expect(currentPage).toHaveText('2');
      await page.waitForLoadState('networkidle');
      await expect(thumbnail(page, 1)).toHaveAttribute('aria-current', 'true');
    });

    // The rest of what the keys do is shared with the buttons, or covered in
    // ImageSidebar.test.tsx
    test.describe('with the arrow keys', () => {
      const expectOpen = (page: Page, nthChild: number) =>
        expect(thumbnail(page, nthChild)).toHaveAttribute(
          'aria-current',
          'true'
        );

      test('ArrowRight and ArrowLeft step like the Next and Previous buttons, leaving focus where it was and announcing the image', async ({
        page,
        context,
      }) => {
        await searchImages('cats', context, page, 'phase3');
        await openSidebar(1, page);
        await expect(closeButton(page)).toBeFocused();

        await page.keyboard.press('ArrowRight');
        await expectOpen(page, 2);
        await expect(page).toHaveURL(
          new RegExp(`#${await thumbnail(page, 2).getAttribute('id')}$`)
        );
        await expect(closeButton(page)).toBeFocused();

        await expect(announcement(page)).not.toBeEmpty();
        const title = await sidebar(page)
          .getByRole('heading', { level: 2 })
          .textContent();
        await expect(announcement(page)).toHaveText(title!.trim());

        await page.keyboard.press('ArrowLeft');
        await expectOpen(page, 1);
        await expect(closeButton(page)).toBeFocused();
      });

      test('ArrowRight on the last image of a page of results opens the first image of the next page, and ArrowLeft returns to the last image of the page before', async ({
        page,
        context,
      }) => {
        await searchImages('cats', context, page, 'phase3');
        const currentPage = page.getByTestId('current-page').first();
        const count = await resultsGrid(page).getByRole('link').count();
        await openSidebar(count, page);

        await page.keyboard.press('ArrowRight');
        await expect(currentPage).toHaveText('2');
        await expectOpen(page, 1);

        await page.keyboard.press('ArrowLeft');
        await expect(currentPage).toHaveText('1');
        await expectOpen(page, count);
      });

      test("the browser's Back goes to the image stepped from, as Alt+ArrowLeft is Back", async ({
        page,
        context,
      }) => {
        await searchImages('cats', context, page, 'phase3');
        await openSidebar(1, page);

        await page.keyboard.press('ArrowRight');
        await expectOpen(page, 2);

        await page.goBack();
        await expectOpen(page, 1);
      });
    });
  });

  test.describe('Accessibility', () => {
    test('the sidebar can be opened and closed with the keyboard', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);

      await thumbnail(page, 1).focus();
      await page.keyboard.press('Enter');
      await expect(sidebar(page)).toBeVisible();
      await expectFocusInside(sidebar(page));

      // Going backwards from the sidebar lands on the selected thumbnail, not
      // at the end of the results
      await page.keyboard.press('Shift+Tab');
      await expect(thumbnail(page, 1)).toBeFocused();

      await page.keyboard.press('Escape');
      await expect(sidebar(page)).toHaveCount(0);
    });

    test('focus moves into the sidebar when it opens and back to the thumbnail when it closes', async ({
      page,
      context,
    }) => {
      await searchImages('art of science', context, page);

      // In this search at the default viewport, thumbnails 5, 6, 9 and 10 change
      // row when the sidebar closes and the grid gets its width back, which
      // remounts them (1 to 4 don't). If the layout changes, this may need a
      // different number.
      await openSidebar(5, page);

      await expectFocusInside(sidebar(page));

      await page.keyboard.press('Escape');
      await expect(thumbnail(page, 5)).toBeFocused();
    });

    test('an image opened from the URL leaves focus alone', async ({
      page,
      context,
    }) => {
      await searchImages(imageWithContributor, context, page);
      await openSidebar(1, page);

      // The image's id is now in the URL, so reloading opens it from there
      await page.reload();

      await expect(sidebar(page)).toBeVisible();
      await expect(
        sidebar(page).getByRole('heading', { level: 2 })
      ).toBeVisible();
      await page.waitForTimeout(1000);
      await expect(sidebar(page)).not.toBeFocused();
      await expect(sidebar(page).locator(':focus')).toHaveCount(0);
    });

    test('focus stays on the thumbnail while the cookie banner is showing', async ({
      page,
      context,
    }) => {
      // No consent cookie, so the real banner shows
      await enableImageSidebar(context);
      await page.goto(`${baseUrl}/search/images?query=${imageWithContributor}`);
      await expect(
        page.getByRole('button', { name: 'Accept all' })
      ).toBeVisible();

      // The banner covers the page, so this is by keyboard rather than a click
      await thumbnail(page, 1).focus();
      await page.keyboard.press('Enter');
      await expect(sidebar(page)).toBeVisible();

      // The sidebar shows the image once it's loaded, which is after focus
      // would have moved
      await expect(
        sidebar(page).getByRole('heading', { level: 2 })
      ).toBeVisible();
      await expect(thumbnail(page, 1)).toBeFocused();
    });
  });
}); // Desktop

test.describe('Small screens', () => {
  const screen = { width: 390, height: 844 };
  const scrolledDown = 600;
  test.use({ viewport: screen });

  test('the sidebar fills the screen, keeps focus inside and closing it restores the scroll position of the grid', async ({
    page,
    context,
  }) => {
    await searchImages('art of science', context, page);
    await page.mouse.wheel(0, scrolledDown);
    await expect
      .poll(() => page.evaluate(() => window.scrollY))
      .toBe(scrolledDown);

    // Choose a thumbnail that's already in view, so opening it doesn't scroll
    const links = resultsGrid(page).getByRole('link');
    let visible;
    for (let i = 0; i < (await links.count()); i++) {
      const box = await links.nth(i).boundingBox();
      if (box && box.y > 0 && box.y + box.height < screen.height) {
        visible = links.nth(i);
        break;
      }
    }
    await visible!.click();

    const pane = await sidebar(page).boundingBox();

    // The whole screen, allowing a pixel of rounding
    expect(pane!.width).toBeGreaterThanOrEqual(screen.width - 1);
    expect(pane!.height).toBeGreaterThanOrEqual(screen.height - 1);

    // Tabbing can't leave it: go once round all of its tab stops and a step
    // past, forwards and then backwards
    await expect(
      sidebar(page).getByRole('heading', { level: 2 })
    ).toBeVisible();
    const tabStops = await sidebar(page).locator('a[href], button').count();
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i <= tabStops; i++) {
        await page.keyboard.press(key);
        await expectFocusInside(sidebar(page));
      }
    }

    await sidebar(page)
      .getByRole('button', { name: 'Close image details' })
      .click();
    await expect(sidebar(page)).toHaveCount(0);

    // Scroll positions can be fractional, so allow for a pixel of rounding
    const scrollAfter = await page.evaluate(() => window.scrollY);
    expect(Math.abs(scrollAfter - scrolledDown)).toBeLessThanOrEqual(1);
  });

  test('an image opened from the URL focuses the sidebar, so Tab goes to the close button', async ({
    page,
    context,
  }) => {
    await searchImages(imageWithContributor, context, page);
    await openSidebar(1, page);

    await page.reload();

    await expect(
      sidebar(page).getByRole('heading', { level: 2 })
    ).toBeVisible();
    await expect(sidebar(page)).toBeFocused();

    await page.keyboard.press('Tab');
    await expect(closeButton(page)).toBeFocused();
  });

  test('the step buttons are in a bar at the bottom, and the grid is left on the image stepped to', async ({
    page,
    context,
  }) => {
    await searchImages('cats', context, page, 'phase3');

    // Read while the grid can be seen: once the sidebar covers it, it's hidden
    const [second, third] = await Promise.all(
      [2, 3].map(n => thumbnail(page, n).getAttribute('id'))
    );
    await openSidebar(1, page);

    // The sidebar slides up into place, so this waits for it to settle. It
    // also catches a bar rendered off screen, which toBeVisible doesn't.
    const bar = sidebar(page).getByRole('button', { name: 'Next image' });
    await expect(bar).toBeInViewport();

    const box = (await bar.boundingBox())!;
    const close = (await closeButton(page).boundingBox())!;

    // Down on the bottom edge, the bar's padding aside, rather than up in the
    // header beside Close
    expect(box.y).toBeGreaterThan(close.y + close.height);
    expect(screen.height - (box.y + box.height)).toBeLessThan(box.height);

    // Waits for the image to render, not just for the URL, which changes
    // first: clicking any sooner can undo the step (#13964)
    const stepTo = async (id: string | null) => {
      await bar.click();
      await expect(page.locator(`#${id}`)).toHaveAttribute(
        'aria-current',
        'true'
      );
    };
    await stepTo(second);
    await stepTo(third);

    // The grid is behind the sidebar, but still scrolled, so closing leaves
    // the image stepped to in view
    await closeButton(page).click();
    await expect(sidebar(page)).toHaveCount(0);
    await expect(thumbnail(page, 3)).toBeInViewport();
  });
});

test.describe('No regression', () => {
  test('thumbnails keep the analytics attributes GTM reads when an image is opened', async ({
    page,
    context,
  }) => {
    await searchImages(imageWithContributor, context, page);

    // With GTM blocked in these tests we can't see the event itself, only that
    // the thumbnail still carries what GTM needs to send it.
    await expect(thumbnail(page, 1)).toHaveAttribute(
      'data-gtm-trigger',
      'open_image_modal'
    );
    await expect(thumbnail(page, 1)).toHaveAttribute(
      'data-gtm-position-in-list',
      '1'
    );
  });
});
