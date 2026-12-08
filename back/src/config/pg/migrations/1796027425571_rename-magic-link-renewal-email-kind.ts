import type { MigrationBuilder } from "node-pg-migrate";

/**
 * CANCELLED, du to performance issue, we can't execute this migration and we probably wouldn't
 * mail send before this migration are MAGIC_LINK_RENEWAL
 * signed by: Céline, Enguerran, Tom, Tristan
 */
export async function up(pgm: MigrationBuilder): Promise<void> {
  // pgm.sql(`
  //   UPDATE notifications_email
  //   SET email_kind = 'LINK_RENEWAL',
  //       params = (params - 'magicLink') || jsonb_build_object('link', params->'magicLink')
  //   WHERE email_kind = 'MAGIC_LINK_RENEWAL'
  // `);
}

export async function down(pgm: MigrationBuilder): Promise<void> {
  // pgm.sql(`
  //   UPDATE notifications_email
  //   SET email_kind = 'MAGIC_LINK_RENEWAL',
  //       params = (params - 'link') || jsonb_build_object('magicLink', params->'link')
  //   WHERE email_kind = 'LINK_RENEWAL'
  // `);
}
