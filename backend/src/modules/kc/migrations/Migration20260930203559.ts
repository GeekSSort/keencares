import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260930203559 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_bundle" drop constraint if exists "kc_bundle_handle_unique";`);
    this.addSql(`create table if not exists "kc_bundle" ("id" text not null, "title" text not null, "handle" text not null, "description" text null, "image" text null, "items" jsonb not null, "discount_type" text check ("discount_type" in ('percent', 'fixed_price')) not null default 'percent', "discount_value" integer not null, "badge" text null, "theme" text not null default 'green', "active" boolean not null default true, "rank" integer not null default 0, "starts_at" timestamptz null, "ends_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_bundle_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kc_bundle_handle_unique" ON "kc_bundle" ("handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_bundle_deleted_at" ON "kc_bundle" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_bundle" cascade;`);
  }

}
