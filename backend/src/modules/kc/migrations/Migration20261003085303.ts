import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261003085303 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_banner" ("id" text not null, "title" text not null, "image" text not null, "image_mobile" text null, "link" text null, "placement" text check ("placement" in ('home_top', 'home_middle')) not null default 'home_top', "active" boolean not null default true, "starts_at" timestamptz null, "ends_at" timestamptz null, "rank" integer not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_banner_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_banner_deleted_at" ON "kc_banner" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_banner" cascade;`);
  }

}
