import type { MigrationBuilder } from "node-pg-migrate";

const inseeEstablishmentsDataTable = "insee_establishments_data";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable(inseeEstablishmentsDataTable, {
    siret: { type: "char(14)", primaryKey: true },
    name: { type: "text", notNull: true },
    commercial_name: { type: "text" },
    street_number_and_address: { type: "text", notNull: true },
    postcode: { type: "text", notNull: true },
    city: { type: "text", notNull: true },
    department_code: { type: "text", notNull: true },
    commune_insee_code: { type: "text", notNull: true },
    diffusion_status: {
      type: "text",
      notNull: true,
      check: "diffusion_status IN ('diffusible', 'partiallyDiffusible')",
    },
    is_open: { type: "boolean", notNull: true },
    naf_code: { type: "text" },
    naf_nomenclature: { type: "text" },
    number_employees: { type: "text", notNull: true },
    last_insee_check_date: { type: "timestamptz", notNull: true },
  });

  pgm.createIndex(inseeEstablishmentsDataTable, "last_insee_check_date");
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable(inseeEstablishmentsDataTable);
}
