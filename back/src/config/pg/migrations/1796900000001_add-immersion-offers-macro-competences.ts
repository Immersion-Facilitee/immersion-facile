import type { MigrationBuilder } from "node-pg-migrate";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable(
    "immersion_offers_macro_competences",
    {
      siret: { type: "char(14)", notNull: true, primaryKey: true },
      appellation_code: { type: "integer", notNull: true, primaryKey: true },
      code_macro_competence: {
        type: "varchar(10)",
        notNull: true,
        primaryKey: true,
        references: "public_macro_competences_data(code)",
      },
    },
    {
      constraints: {
        foreignKeys: {
          columns: ["siret", "appellation_code"],
          references: "immersion_offers(siret, appellation_code)",
          onDelete: "CASCADE",
        },
      },
    },
  );

  pgm.createIndex(
    "immersion_offers_macro_competences",
    "code_macro_competence",
  );
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable("immersion_offers_macro_competences");
}
