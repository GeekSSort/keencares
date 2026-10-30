import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261030202726 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_contact" add column if not exists "due_on" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_contact" drop column if exists "due_on";`);
  }

}
