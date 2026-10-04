import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004053547 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_popup" drop constraint if exists "kc_popup_theme_check";`);

    this.addSql(`alter table if exists "kc_popup" add column if not exists "style" jsonb null;`);
    this.addSql(`alter table if exists "kc_popup" add constraint "kc_popup_theme_check" check("theme" in ('green', 'lime', 'rose', 'sky', 'sun', 'cobalt', 'ink', 'white'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_popup" drop constraint if exists "kc_popup_theme_check";`);

    this.addSql(`alter table if exists "kc_popup" drop column if exists "style";`);

    this.addSql(`alter table if exists "kc_popup" add constraint "kc_popup_theme_check" check("theme" in ('green', 'lime', 'rose', 'sky', 'sun', 'cobalt', 'ink'));`);
  }

}
