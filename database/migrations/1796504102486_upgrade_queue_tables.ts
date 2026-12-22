import { BaseSchema } from '@adonisjs/lucid/schema'
import { KnexQueueSchemaService } from '@adonisjs/queue/drivers/knex_adapter'

/**
 * Upgrades queue tables created before @adonisjs/queue 0.7 to the storage of the installed
 * @boringnode/queue — the steps `node ace queue:migrate` runs on SQLite: schedule dates as epoch
 * milliseconds (until then a worker processes no job), then the dedup columns and their unique
 * (queue, dedup_id) index. Every step detects whether it is needed, so tables created by the
 * migration above (fresh install, tests) are left untouched.
 */
export default class extends BaseSchema {
  async up() {
    // Deferred, not run inline: a `--dry-run` executes up() for real, outside any transaction.
    this.defer(async (db) => {
      const schemaService = new KnexQueueSchemaService(db.getWriteClient())

      if (await schemaService.needsScheduleDatesMigration()) {
        await schemaService.migrateScheduleDates()
      }
      await schemaService.addDedupColumns()
    })
  }

  /**
   * One-way: the previous storage format cannot be restored, and the installed queue only
   * works with the new one.
   */
  async down() {}
}
