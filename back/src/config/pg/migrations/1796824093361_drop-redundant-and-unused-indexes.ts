import type { MigrationBuilder } from "node-pg-migrate";

const droppedIndexes = [
  {
    // replaced by searches_made__appellation_code_unicity (search_made_id, appellation_code)
    name: "searches_made__appellation_code_search_made_id_index",
    table: "searches_made__appellation_code",
    columns: "search_made_id",
  },
  {
    // never used, not replaced
    name: "searches_made__appellation_code_appellation_code_index",
    table: "searches_made__appellation_code",
    columns: "appellation_code",
  },
  {
    // replaced by notifications_email_recipients_unique (notifications_email_id, email)
    name: "notifications_email_recipients_notifications_email_id_index",
    table: "notifications_email_recipients",
    columns: "notifications_email_id",
  },
  {
    // replaced by phone_numbers_phone_number_key (phone_number)
    name: "phone_numbers_phone_number_index",
    table: "phone_numbers",
    columns: "phone_number",
  },
  {
    // replaced by authenticated_users_email_key (email)
    name: "authenticated_users_email_index",
    table: "users",
    columns: "email",
  },
  {
    // replaced by immersion_offers_unicity (siret, appellation_code)
    name: "immersion_offers_siret_index",
    table: "immersion_offers",
    columns: "siret",
  },
  {
    // replaced by appellations_public_data_pkey (ogr_appellation)
    name: "public_appellations_data_ogr_appellation_index",
    table: "public_appellations_data",
    columns: "ogr_appellation",
  },
];

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.noTransaction();

  for (const { name } of droppedIndexes)
    pgm.sql(`DROP INDEX CONCURRENTLY IF EXISTS ${name};`);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.noTransaction();

  for (const { name, table, columns } of droppedIndexes) {
    pgm.sql(`DROP INDEX CONCURRENTLY IF EXISTS ${name};`);
    pgm.sql(
      `CREATE INDEX CONCURRENTLY IF NOT EXISTS ${name} ON ${table} (${columns});`,
    );
  }
}
