import type { MigrationBuilder } from "node-pg-migrate";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.createTable("public_macro_competences_data", {
    code: { type: "varchar(10)", primaryKey: true },
    libelle: { type: "text", notNull: true },
    type: {
      type: "varchar(40)",
      notNull: true,
      check:
        "type IN ('MACRO-SAVOIR-FAIRE', 'MACRO-SAVOIR-ETRE-PROFESSIONNEL')",
    },
  });

  pgm.createTable("public_romes_macro_competences", {
    code_rome: {
      type: "char(5)",
      notNull: true,
      primaryKey: true,
      references: "public_romes_data(code_rome)",
      onDelete: "CASCADE",
    },
    code_macro_competence: {
      type: "varchar(10)",
      notNull: true,
      primaryKey: true,
      references: "public_macro_competences_data(code)",
      onDelete: "CASCADE",
    },
  });

  pgm.createIndex("public_romes_macro_competences", "code_macro_competence");
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  pgm.dropTable("public_romes_macro_competences");
  pgm.dropTable("public_macro_competences_data");
}
