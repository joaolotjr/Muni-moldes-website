import { MigrationInterface, QueryRunner } from 'typeorm';

export class AcessoPorIa1796184211521 implements MigrationInterface {
  name = 'AcessoPorIa1796184211521';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "ai_access_tokens" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "user_id" uuid NOT NULL,
                "name" character varying(80) NOT NULL,
                "token_hash" character(64) NOT NULL,
                "prefix" character varying(12) NOT NULL,
                "permissions" text array NOT NULL,
                "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL,
                "last_used_at" TIMESTAMP WITH TIME ZONE,
                "revoked_at" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_7a79f4236f235bf3ff3d8326404" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_c1414137f8ea635c28d1ca7101" ON "ai_access_tokens" ("token_hash")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_048c80a970b45b5b70f697391c" ON "ai_access_tokens" ("user_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "ai_access_tokens"
            ADD CONSTRAINT "FK_048c80a970b45b5b70f697391c1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "ai_access_tokens" DROP CONSTRAINT "FK_048c80a970b45b5b70f697391c1"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_048c80a970b45b5b70f697391c"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_c1414137f8ea635c28d1ca7101"
        `);
    await queryRunner.query(`
            DROP TABLE "ai_access_tokens"
        `);
  }
}
