import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004181745 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_purchase" add column if not exists "tax" real not null default 0;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_purchase" drop column if exists "tax";`);
  }

}
