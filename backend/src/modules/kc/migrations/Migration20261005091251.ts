import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261005091251 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_contact" ("id" text not null, "phone" text not null, "product_id" text null, "order_id" text null, "how" text not null, "note" text null, "actor" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_contact_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_contact_phone" ON "kc_contact" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_contact_deleted_at" ON "kc_contact" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_contact" cascade;`);
  }

}
