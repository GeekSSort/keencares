import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261124125825 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_banner" add column if not exists "button_label" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_banner" drop column if exists "button_label";`);
  }

}
