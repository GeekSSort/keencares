import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215125037 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_ad_page" drop constraint if exists "kc_ad_page_handle_unique";`);
    this.addSql(`create table if not exists "kc_ad_lead" ("id" text not null, "ad_page_id" text not null, "phone" text not null, "name" text null, "district" text null, "address" text null, "qty" integer not null default 1, "status" text not null default 'open', "order_id" text null, "note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_ad_lead_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_ad_lead_deleted_at" ON "kc_ad_lead" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_ad_lead_ad_page_id_phone" ON "kc_ad_lead" ("ad_page_id", "phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_ad_lead_status" ON "kc_ad_lead" ("status") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kc_ad_page" ("id" text not null, "title" text not null, "handle" text not null, "subline" text null, "product_id" text not null, "variant_id" text null, "image" text null, "video_url" text null, "points" jsonb null, "packs" jsonb null, "sections" jsonb null, "lang" text not null default 'bn', "active" boolean not null default true, "visits" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_ad_page_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kc_ad_page_handle_unique" ON "kc_ad_page" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_ad_page_deleted_at" ON "kc_ad_page" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_ad_lead" cascade;`);

    this.addSql(`drop table if exists "kc_ad_page" cascade;`);
  }

}
