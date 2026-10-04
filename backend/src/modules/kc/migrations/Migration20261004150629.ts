import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004150629 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_expense" ("id" text not null, "spent_on" text not null, "category" text not null, "amount" integer not null, "note" text null, "created_by" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_expense_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_expense_spent_on" ON "kc_expense" ("spent_on") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_expense_deleted_at" ON "kc_expense" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_expense" cascade;`);
  }

}
