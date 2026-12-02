import { MigrationInterface, QueryRunner } from 'typeorm';

export class RegistroViaIa1796186594163 implements MigrationInterface {
  name = 'RegistroViaIa1796186594163';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "audit_logs"
            ADD "via" character varying(120)
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "audit_logs" DROP COLUMN "via"
        `);
  }
}
