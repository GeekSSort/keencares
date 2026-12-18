import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261218122651 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_drawer_payout" ("id" text not null, "amount" integer not null, "reason" text not null, "ref" text null, "created_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_drawer_payout_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_drawer_payout_deleted_at" ON "kc_drawer_payout" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "kc_cash_closing" add column if not exists "paid_out" integer not null default 0;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_drawer_payout" cascade;`);

    this.addSql(`alter table if exists "kc_cash_closing" drop column if exists "paid_out";`);
  }

}
