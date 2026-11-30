import { MigrationInterface, QueryRunner } from 'typeorm';

export class TraducoesDeConteudo1796012849380 implements MigrationInterface {
  name = 'TraducoesDeConteudo1796012849380';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "content_translations" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "entity_type" character varying(30) NOT NULL,
                "entity_id" character varying(64) NOT NULL,
                "field" character varying(60) NOT NULL,
                "lang" character varying(5) NOT NULL DEFAULT 'en',
                "source_text" text NOT NULL,
                "text" text,
                "status" character varying(20) NOT NULL DEFAULT 'pending',
                "last_error" character varying(300),
                "attempts" integer NOT NULL DEFAULT '0',
                "reviewed_by" character varying(150),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_4a97bf314a12293b8036b3af694" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_4d0c897a79b3f860d61c983570" ON "content_translations" ("status")
        `);
    await queryRunner.query(`
            CREATE UNIQUE INDEX "IDX_56e80102b3f7e4b3781ff3e3d2" ON "content_translations" ("entity_type", "entity_id", "field", "lang")
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            DROP INDEX "public"."IDX_56e80102b3f7e4b3781ff3e3d2"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_4d0c897a79b3f860d61c983570"
        `);
    await queryRunner.query(`
            DROP TABLE "content_translations"
        `);
  }
}
