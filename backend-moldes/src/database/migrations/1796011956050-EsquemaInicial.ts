import { MigrationInterface, QueryRunner } from 'typeorm';

export class EsquemaInicial1796011956050 implements MigrationInterface {
  name = 'EsquemaInicial1796011956050';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            CREATE TABLE "audit_logs" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "user_id" uuid,
                "user_name" character varying(150),
                "user_email" character varying(150),
                "action" character varying(40) NOT NULL,
                "area" character varying(40) NOT NULL,
                "target" character varying(255),
                "target_id" character varying(64),
                "ip" character varying(64),
                CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_2cd10fda8276bb995288acfbfb" ON "audit_logs" ("created_at")
        `);
    await queryRunner.query(`
            CREATE TABLE "clients" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(150) NOT NULL,
                "type" character varying(20) NOT NULL DEFAULT 'client',
                "logo_url" character varying(255),
                "city" character varying(120),
                "link" character varying(300),
                "testimonial" text,
                "testimonial_author" character varying(150),
                "testimonial_role" character varying(150),
                "is_active" boolean NOT NULL DEFAULT true,
                "sort_order" integer NOT NULL DEFAULT '0',
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_f1ab7cf3a5714dbc6bb4e1c28a4" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "product_images" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "product_id" uuid NOT NULL,
                "image_url" character varying(255) NOT NULL,
                "is_cover" boolean NOT NULL DEFAULT false,
                CONSTRAINT "PK_1974264ea7265989af8392f63a1" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "products" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(200) NOT NULL,
                "slug" character varying(220) NOT NULL,
                "description" text,
                "dimensions" character varying(100),
                "final_weight" character varying(50),
                "code" character varying(30),
                "cavities" integer,
                "material" character varying(100),
                "piece_weight" character varying(50),
                "min_order" integer,
                "is_featured" boolean NOT NULL DEFAULT false,
                "badge" character varying(20),
                "sort_order" integer NOT NULL DEFAULT '0',
                "collection_id" uuid,
                "is_active" boolean NOT NULL DEFAULT true,
                "active_from" TIMESTAMP WITH TIME ZONE,
                "active_until" TIMESTAMP WITH TIME ZONE,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_464f927ae360106b783ed0b4106" UNIQUE ("slug"),
                CONSTRAINT "UQ_7cfc24d6c24f0ec91294003d6b8" UNIQUE ("code"),
                CONSTRAINT "PK_0806c755e0aca124e67c0cf6d7d" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "collections" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(100) NOT NULL,
                "slug" character varying(120) NOT NULL,
                "is_active" boolean NOT NULL DEFAULT true,
                "cover_url" character varying(255),
                "sort_order" integer NOT NULL DEFAULT '0',
                "active_from" TIMESTAMP WITH TIME ZONE,
                "active_until" TIMESTAMP WITH TIME ZONE,
                CONSTRAINT "UQ_99d0d14f9f23b45d2c6648c4b57" UNIQUE ("slug"),
                CONSTRAINT "PK_21c00b1ebbd41ba1354242c5c4e" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "news_posts" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "title" character varying(200) NOT NULL,
                "slug" character varying(220) NOT NULL,
                "excerpt" character varying(160) NOT NULL DEFAULT '',
                "content" text NOT NULL DEFAULT '',
                "category" character varying(30) NOT NULL,
                "tags" text array NOT NULL DEFAULT '{}',
                "cover_image_url" character varying(255),
                "status" character varying(20) NOT NULL DEFAULT 'draft',
                "published_at" TIMESTAMP WITH TIME ZONE,
                "author_name" character varying(150),
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_f95fffe8fe305779d91176ffce2" UNIQUE ("slug"),
                CONSTRAINT "PK_95a44578e2b4bb7ca42e3ef4de6" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "site_settings" (
                "id" integer NOT NULL,
                "data" jsonb NOT NULL DEFAULT '{}',
                "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_e4290e8371a166d7e066d131f6e" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
                "name" character varying(150) NOT NULL,
                "email" character varying(150) NOT NULL,
                "password_hash" character varying(255) NOT NULL,
                "permissions" text array NOT NULL DEFAULT '{}',
                "is_active" boolean NOT NULL DEFAULT true,
                "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
    await queryRunner.query(`
            CREATE TABLE "product_collections" (
                "product_id" uuid NOT NULL,
                "collection_id" uuid NOT NULL,
                CONSTRAINT "PK_662f5fbef7b3b65daf2c4ce25c0" PRIMARY KEY ("product_id", "collection_id")
            )
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_c876fae7420b26100e0767e7ad" ON "product_collections" ("product_id")
        `);
    await queryRunner.query(`
            CREATE INDEX "IDX_2f6ff219d1b76f164f46f514fc" ON "product_collections" ("collection_id")
        `);
    await queryRunner.query(`
            ALTER TABLE "product_images"
            ADD CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "products"
            ADD CONSTRAINT "FK_e6c272f6bc9b9182f4311a1de7e" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
    await queryRunner.query(`
            ALTER TABLE "product_collections"
            ADD CONSTRAINT "FK_c876fae7420b26100e0767e7ad1" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE
        `);
    await queryRunner.query(`
            ALTER TABLE "product_collections"
            ADD CONSTRAINT "FK_2f6ff219d1b76f164f46f514fcd" FOREIGN KEY ("collection_id") REFERENCES "collections"("id") ON DELETE CASCADE ON UPDATE CASCADE
        `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
            ALTER TABLE "product_collections" DROP CONSTRAINT "FK_2f6ff219d1b76f164f46f514fcd"
        `);
    await queryRunner.query(`
            ALTER TABLE "product_collections" DROP CONSTRAINT "FK_c876fae7420b26100e0767e7ad1"
        `);
    await queryRunner.query(`
            ALTER TABLE "products" DROP CONSTRAINT "FK_e6c272f6bc9b9182f4311a1de7e"
        `);
    await queryRunner.query(`
            ALTER TABLE "product_images" DROP CONSTRAINT "FK_4f166bb8c2bfcef2498d97b4068"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_2f6ff219d1b76f164f46f514fc"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_c876fae7420b26100e0767e7ad"
        `);
    await queryRunner.query(`
            DROP TABLE "product_collections"
        `);
    await queryRunner.query(`
            DROP TABLE "users"
        `);
    await queryRunner.query(`
            DROP TABLE "site_settings"
        `);
    await queryRunner.query(`
            DROP TABLE "news_posts"
        `);
    await queryRunner.query(`
            DROP TABLE "collections"
        `);
    await queryRunner.query(`
            DROP TABLE "products"
        `);
    await queryRunner.query(`
            DROP TABLE "product_images"
        `);
    await queryRunner.query(`
            DROP TABLE "clients"
        `);
    await queryRunner.query(`
            DROP INDEX "public"."IDX_2cd10fda8276bb995288acfbfb"
        `);
    await queryRunner.query(`
            DROP TABLE "audit_logs"
        `);
  }
}
