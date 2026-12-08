import { MigrationInterface, QueryRunner } from 'typeorm';

export class VersaoDaSessao1796697677087 implements MigrationInterface {
  name = 'VersaoDaSessao1796697677087';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "users"
            ADD "session_version" integer NOT NULL DEFAULT '0'
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "users" DROP COLUMN "session_version"
        `);
  }
}
