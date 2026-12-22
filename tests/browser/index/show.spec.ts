import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DocumentFactory } from '#database/factories/document_factory'
import { STATUS_ORDER } from '#values/adapters/bip'

test.group('home — status filters', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // Mechanism, not policy: expectations derive from STATUS_ORDER, so reordering it never breaks this.
  test('lists the statuses by STATUS_ORDER, then the unlisted ones as they appear', async ({
    visit,
    route,
    assert,
  }) => {
    const statuses = ['zzz-unknown', ...STATUS_ORDER.toReversed(), 'aaa-unknown', STATUS_ORDER[0]]
    await DocumentFactory.merge(
      statuses.map((Status, index) => ({
        project: 'bips',
        number: String(index + 1),
        sortOrder: index + 1,
        preamble: JSON.stringify({ Status }),
      }))
    ).createMany(statuses.length)

    const page = await visit(route('home'))

    const filters = await page.locator('.bips-filters').getByRole('button').allTextContents()
    assert.deepEqual(filters, ['All', ...STATUS_ORDER, 'zzz-unknown', 'aaa-unknown'])
  })
})

test.group('home — catalog table', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // The table's box hides what sticks out, so a column that does not fit cannot be reached.
  // flow-allow flow-design-tests: the rule says not to test sizes, but a cut column still counts as
  // visible, so only the widths show that the reader does not see it in full.
  test('shows the last column in full on a {width}px screen')
    .with([{ width: 320 }, { width: 375 }, { width: 768 }])
    .run(async ({ visit, route, assert }, { width }) => {
      await DocumentFactory.merge({
        project: 'bips',
        number: '443',
        sortOrder: 443,
        title: 'OP_CHECKCONTRACTVERIFY',
        preamble: JSON.stringify({
          Status: 'Deployed',
          Type: 'Specification',
          Layer: 'Consensus (soft fork)',
          Author: 'Salvatore Ingala <salvatore@example.com>',
        }),
      }).create()

      const page = await visit(route('home'))
      await page.setViewportSize({ width, height: 720 })

      await page.assertVisible(page.getByRole('cell', { name: 'Deployed', exact: true }))
      const cut = await page.evaluate<number>(`(() => {
        const box = document.querySelector('.bips-table-wrap')
        return box.scrollWidth - box.clientWidth
      })()`)
      assert.equal(cut, 0)
    })
})
