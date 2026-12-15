import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215121945 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_offer_page" drop constraint if exists "kc_offer_page_handle_unique";`);
    this.addSql(`create table if not exists "kc_offer_page" ("id" text not null, "title" text not null, "handle" text not null, "intro" text null, "image" text null, "product_ids" jsonb null, "category_id" text null, "in_menu" boolean not null default true, "active" boolean not null default true, "starts_at" timestamptz null, "ends_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_offer_page_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kc_offer_page_handle_unique" ON "kc_offer_page" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_offer_page_deleted_at" ON "kc_offer_page" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_offer_page" cascade;`);
  }

}
