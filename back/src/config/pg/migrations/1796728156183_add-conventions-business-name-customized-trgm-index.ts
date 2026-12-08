import type { MigrationBuilder } from "node-pg-migrate";

const conventionsBusinessNameCustomizedTrgmIndex =
  "conventions_business_name_customized_trgm_index";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.noTransaction();

  pgm.sql(`
    CREATE INDEX CONCURRENTLY IF NOT EXISTS ${conventionsBusinessNameCustomizedTrgmIndex}
    ON conventions USING gin (business_name_customized gin_trgm_ops)
  `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.noTransaction();

  pgm.sql(
    `DROP INDEX CONCURRENTLY IF EXISTS ${conventionsBusinessNameCustomizedTrgmIndex}`,
  );
}
