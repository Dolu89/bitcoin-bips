import { test } from '@japa/runner'
import testUtils from '@adonisjs/core/services/test_utils'
import { DocumentFactory } from '#database/factories/document_factory'

test.group('home — catalog table', (group) => {
  group.each.setup(() => testUtils.db().truncate())

  // The table's box hides what sticks out, so a column that does not fit cannot be reached.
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

      const cut = await page.evaluate<number>(`(() => {
        const box = document.querySelector('.bips-table-wrap')
        return box.scrollWidth - box.clientWidth
      })()`)
      assert.equal(cut, 0)
    })
})
