import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004190954 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_writeoff" ("id" text not null, "variant_id" text not null, "title" text not null, "quantity" integer not null, "cost" real null, "reason" text not null, "day" text not null, "note" text null, "created_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_writeoff_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_writeoff_variant_id" ON "kc_writeoff" ("variant_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_writeoff_day" ON "kc_writeoff" ("day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_writeoff_deleted_at" ON "kc_writeoff" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_writeoff" cascade;`);
  }

}
