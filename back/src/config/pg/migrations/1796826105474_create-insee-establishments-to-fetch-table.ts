import type { MigrationBuilder } from "node-pg-migrate";

const inseeEstablishmentsToFetchTable = "insee_establishments_to_fetch";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable(inseeEstablishmentsToFetchTable, {
    siret: { type: "char(14)", primaryKey: true },
    last_try_date: { type: "timestamptz" },
    last_batch_error: { type: "text" },
  });
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable(inseeEstablishmentsToFetchTable);
}
