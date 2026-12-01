import type { MigrationBuilder } from "node-pg-migrate";

export async function up(pgm: MigrationBuilder): Promise<void> {
  pgm.addTypeValue("otp_challenge_purpose", "accessAssessment", {
    ifNotExists: true,
  });
  pgm.addTypeValue("otp_challenge_purpose", "fillAssessment", {
    ifNotExists: true,
  });
}

export async function down(): Promise<void> {}
