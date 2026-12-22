import type { Page } from 'playwright'
import { useFake } from '@japa/plugin-adonisjs/helpers'
import PandocService from '#services/pandoc_service'
import FakePandocService from '#services/fake_pandoc_service'
import type { FakePandocOptions } from '#services/fake_pandoc_service'
import SearchService from '#services/search_service'
import FakeSearchService from '#services/fake_search_service'
import type { FakeSearchOptions } from '#services/fake_search_service'

/**
 * Swap a deterministic fake for PandocService for the active test so sync-triggered rendering
 * never shells out. Returns the fake for call assertions; auto-restored at test end.
 */
export function useFakePandoc(options: FakePandocOptions = {}): FakePandocService {
  const fake = new FakePandocService(options)
  useFake(PandocService, fake)
  return fake
}

/**
 * Swap an in-memory fake for SearchService for the active test so search + reindex never touch
 * Meilisearch. Returns the fake for call assertions; auto-restored at test end.
 */
export function useFakeSearch(options: FakeSearchOptions = {}): FakeSearchService {
  const fake = new FakeSearchService(options)
  useFake(SearchService, fake)
  return fake
}

/**
 * Show the page as an upright phone opens it. The page is loaded again at that width, because its
 * script lays the tables out on load, then once the fonts are ready.
 */
export async function openOnPhone(page: Page): Promise<void> {
  await page.setViewportSize({ width: 375, height: 720 })
  await page.reload()
  await page.evaluate('document.fonts.ready.then(() => {})')
}

/**
 * Scroll a spec's table sideways to its end with the wheel, as a reader does: a script would also
 * move a table that the reader cannot scroll. Returns the position reached, 0 when nothing sticks
 * out.
 */
export async function scrollTableToEnd(page: Page): Promise<number> {
  const table = page.locator('.bip-detail table')
  await table.hover()
  await page.mouse.wheel(5000, 0)
  await page.waitForFunction(
    `(({ scrollLeft, clientWidth, scrollWidth }) => scrollLeft + clientWidth >= scrollWidth - 1)(document.querySelector('.bip-detail table'))`,
    null,
    { timeout: 5000 }
  )
  return table.evaluate((element) => element.scrollLeft)
}
