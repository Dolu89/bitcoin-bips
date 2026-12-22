import { test } from '@japa/runner'
import { DateTime } from 'luxon'
import testUtils from '@adonisjs/core/services/test_utils'
import { DocumentFactory } from '#database/factories/document_factory'
import { openOnPhone, scrollTableToEnd } from '#tests/helpers'
import { HEADER_FIELDS } from '#values/adapters/bip'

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

test.group('documents show — header chips', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // Mechanism, not policy: expectations derive from HEADER_FIELDS, so editing it never breaks this.
  test('shows the HEADER_FIELDS present in the preamble, in order', async ({
    visit,
    route,
    assert,
  }) => {
    const present = HEADER_FIELDS.slice(1)
    await DocumentFactory.merge({
      project: 'bips',
      number: '32',
      sortOrder: 32,
      preamble: JSON.stringify({
        'Zzz-Unlisted': 'x',
        ...Object.fromEntries(present.toReversed().map((field) => [field, `${field}-value`])),
      }),
    }).create()

    const page = await visit(route('documents.show', { number: '32' }))

    const chips = await page.locator('.bip-tag').allTextContents()
    assert.deepEqual(
      chips.map((chip) => chip.trim().split(/\s+/)),
      present.map((field) => [field, `${field}-value`])
    )
  })
})

test.group('documents show — phone width', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // flow-allow flow-design-tests: the rule says not to test sizes, but on a page wider than the
  // screen the reader has to drag every line sideways, and only the width of the page shows it.
  test('keeps the page as wide as the screen with {content}')
    .with([
      {
        // Specs cite long URLs and hex strings, which offer the browser no place to break the line.
        content: 'a long URL',
        contentHtml: `<ol><li><a href="https://example.com">https://example.com/${'a'.repeat(200)}</a></li></ol>`,
      },
      {
        content: 'a wide table',
        contentHtml: `<table><tr>${'<td>PSBT_GLOBAL_FIELD</td>'.repeat(9)}</tr></table>`,
      },
    ])
    .run(async ({ visit, route, assert }, { contentHtml }) => {
      await DocumentFactory.merge({
        project: 'bips',
        number: '42',
        sortOrder: 42,
        contentHtml,
      }).create()

      const page = await visit(route('documents.show', { number: '42' }))
      await openOnPhone(page)

      const overflow = await page.evaluate<number>(
        'document.documentElement.scrollWidth - window.innerWidth'
      )
      assert.equal(overflow, 0)
    })

  test('lets the reader scroll a wide table to its last column', async ({
    visit,
    route,
    assert,
  }) => {
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      contentHtml: `<table><tr>${'<td>PSBT_GLOBAL_FIELD</td>'.repeat(9)}</tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await openOnPhone(page)

    assert.isAbove(await scrollTableToEnd(page), 0)
  })

  // Phones fire `resize` when the address bar hides. Laying the table out again at that moment
  // would undo the reader's scroll.
  test('keeps a table where the reader scrolled it when the address bar hides', async ({
    visit,
    route,
    assert,
  }) => {
    const text = 'The transaction in network serialization format the current input spends from.'
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      contentHtml: `<table><tr>${`<td>${text}</td>`.repeat(4)}</tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await openOnPhone(page)
    const reached = await scrollTableToEnd(page)

    await page.setViewportSize({ width: 375, height: 600 })
    // The browser fires `resize` before it draws the next frame.
    await page.evaluate('new Promise((drawn) => requestAnimationFrame(drawn))')

    const kept = await page.locator('.bip-detail table').evaluate((table) => table.scrollLeft)
    assert.equal(kept, reached)
  })

  test('lays a table out again when the phone is turned, so that it fits', async ({
    visit,
    route,
    assert,
  }) => {
    const text = 'The transaction in network serialization format the current input spends from.'
    await DocumentFactory.merge({
      project: 'bips',
      number: '42',
      sortOrder: 42,
      contentHtml: `<table><tr>${`<td>${text}</td>`.repeat(4)}</tr></table>`,
    }).create()

    const page = await visit(route('documents.show', { number: '42' }))
    await openOnPhone(page)
    assert.isAbove(await scrollTableToEnd(page), 0)

    await page.setViewportSize({ width: 720, height: 375 })
    assert.equal(await scrollTableToEnd(page), 0)
  })
})
