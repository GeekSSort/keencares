import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261007043552 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_loyalty_entry" ("id" text not null, "phone" text not null, "customer_id" text null, "order_id" text null, "kind" text not null, "points" integer not null, "taka" integer null, "code" text null, "name" text null, "note" text null, "actor" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_loyalty_entry_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_loyalty_entry_phone" ON "kc_loyalty_entry" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_loyalty_entry_deleted_at" ON "kc_loyalty_entry" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_loyalty_entry" cascade;`);
  }

}
