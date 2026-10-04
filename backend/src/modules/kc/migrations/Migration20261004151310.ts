import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004151310 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_cash_closing" ("id" text not null, "day" text not null, "opening" integer not null default 0, "cash_sales" integer not null default 0, "cash_refunds" integer not null default 0, "expected" integer not null default 0, "counted" integer not null, "difference" integer not null default 0, "carried" integer not null default 0, "note" text null, "closed_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_cash_closing_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_cash_closing_day" ON "kc_cash_closing" ("day") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_cash_closing_deleted_at" ON "kc_cash_closing" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kc_purchase" ("id" text not null, "supplier" text not null, "bought_on" text not null, "invoice_no" text null, "items" jsonb not null, "total" integer not null, "paid" integer not null default 0, "note" text null, "created_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_purchase_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_purchase_supplier" ON "kc_purchase" ("supplier") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_purchase_bought_on" ON "kc_purchase" ("bought_on") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_purchase_deleted_at" ON "kc_purchase" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_cash_closing" cascade;`);

    this.addSql(`drop table if exists "kc_purchase" cascade;`);
  }

}
