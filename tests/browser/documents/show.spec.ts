import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import { DocumentFactory } from '#database/factories/document_factory'

test.group('documents show — ingested, unrendered', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  test('renders a spec whose content_html and content_text are null without error', async ({
    visit,
    route,
  }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      title: 'Null Content Spec',
      contentHtml: null,
      contentText: null,
      toc: null,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))

    await page.assertPath('/42')
    await page.assertVisible('text=Null Content Spec')
  })
})

test.group('documents show — About dates', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // The current project resolves from the test host (BIPS_DOMAIN=127.0.0.1 in .env.test), so the
  // browser path renders a bips page; the NIP first-commit → date-slot path is covered in
  // tests/unit/values/adapters/nip.spec.ts. This proves the About rail renders both a preamble
  // date (Created) and a git-sourced date (Updated) end-to-end through the real template.
  test('renders an Assigned date from the preamble and an Updated date from git', async ({
    visit,
    route,
  }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '32',
      sortOrder: 32,
      title: 'HD Wallets',
      preamble: JSON.stringify({ Status: 'Final', Created: '2012-02-11' }),
      lastCommitAt: DateTime.fromISO('2020-05-01T00:00:00Z'),
    }).create()

    const page = await visit(route('documents.show', { number: '32' }))

    // Scope to the About rail: the date also appears in the raw preamble panel, so an unscoped
    // text= locator is ambiguous under Playwright strict mode. The bip adapter labels the
    // preamble date "Assigned" (it falls back to the spec's `Created` header for the value).
    await page.assertExists('.bip-meta-rail >> text=Assigned')
    await page.assertExists('.bip-meta-rail >> text=2012-02-11')
    await page.assertExists('.bip-meta-rail >> text=Updated')
    await page.assertExists('.bip-meta-rail >> text=2020-05-01')
  })
})

test.group('documents show — phone width', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // Specs cite long URLs and hex strings, which offer the browser no place to break the line.
  test('wraps a long unbreakable string instead of widening the page', async ({
    visit,
    route,
    assert,
  }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      title: 'Long Reference',
      contentHtml: `<ol><li><a href="https://example.com">https://example.com/${'a'.repeat(200)}</a></li></ol>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await page.setViewportSize({ width: 375, height: 720 })

    const overflow = await page.evaluate<number>(
      'document.documentElement.scrollWidth - window.innerWidth'
    )
    assert.equal(overflow, 0)
  })

  test('scrolls a wide table in its own box, with every column reachable', async ({
    visit,
    route,
    assert,
  }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      title: 'Wide Table',
      contentHtml: `<table><tr>${'<td>PSBT_GLOBAL_FIELD</td>'.repeat(8)}<td>last</td></tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await page.setViewportSize({ width: 375, height: 720 })

    const overflow = await page.evaluate<number>(
      'document.documentElement.scrollWidth - window.innerWidth'
    )
    assert.equal(overflow, 0)

    const lastCell = page.getByRole('cell', { name: 'last' })
    await lastCell.scrollIntoViewIfNeeded()
    const box = await lastCell.boundingBox()
    assert.isAtMost(box!.x + box!.width, 375)
  })

  test('keeps inline code whole inside a wide table', async ({ visit, route, assert }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      title: 'Code Table',
      contentHtml: `<table><tr>${'<td><code>PSBT_GLOBAL_FIELD</code></td>'.repeat(8)}</tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await page.setViewportSize({ width: 375, height: 720 })

    const lines = await page.evaluate<number>(
      `document.querySelector('.bip-detail td code').getClientRects().length`
    )
    assert.equal(lines, 1)
  })

  test('keeps short values whole and long texts readable in a table that has to scroll', async ({
    visit,
    route,
    assert,
  }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      title: 'Mixed Table',
      contentHtml: `<table><tr>${'<td><code>PSBT_GLOBAL_FIELD</code></td>'.repeat(3)}
        <td><p><em>1 or 3 bytes</em></p></td>
        <td>The transaction in network serialization format the current input spends from.</td></tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await page.setViewportSize({ width: 375, height: 720 })
    await page.reload()

    const lines = await page.evaluate<number>(
      `document.querySelector('.bip-detail td em').getClientRects().length`
    )
    assert.equal(lines, 1)

    const text = await page.getByText('The transaction in network').boundingBox()
    assert.isAtLeast(text!.width, 375 / 2)
  })

  // Phones fire `resize` in both cases, but laying the table out again resets its sideways scroll.
  test('lays a table out again when the phone is turned, not when its address bar hides', async ({
    visit,
    route,
    assert,
  }) => {
    const text = 'The transaction in network serialization format the current input spends from.'
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      title: 'Text Table',
      contentHtml: `<table><tr>${`<td>${text}</td>`.repeat(4)}</tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    const table = `document.querySelector('.bip-detail table')`
    const wait = { timeout: 3000 }

    await page.setViewportSize({ width: 375, height: 720 })
    await page.waitForFunction(`${table}.scrollWidth > ${table}.clientWidth * 2`, null, wait)

    await page.evaluate(`${table}.scrollLeft = 500`)
    await page.setViewportSize({ width: 375, height: 600 })
    // The browser fires `resize` before it draws the next frame.
    await page.evaluate('new Promise((drawn) => requestAnimationFrame(drawn))')
    assert.equal(await page.evaluate<number>(`${table}.scrollLeft`), 500)

    await page.setViewportSize({ width: 720, height: 375 })
    await page.waitForFunction(`${table}.scrollWidth === ${table}.clientWidth`, null, wait)
  })
})
