import type { MigrationBuilder } from "node-pg-migrate";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable(
    "immersion_offers__skills",
    {
      siret: { type: "char(14)", notNull: true, primaryKey: true },
      appellation_code: { type: "integer", notNull: true, primaryKey: true },
      skill_code: {
        type: "varchar(10)",
        notNull: true,
        primaryKey: true,
        references: "public_skills_data(code)",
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

  pgm.createIndex("immersion_offers__skills", "skill_code");
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable("immersion_offers__skills");
}
