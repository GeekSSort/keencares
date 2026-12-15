import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261215132336 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_ad_page" add column if not exists "gallery" jsonb null, add column if not exists "blocks" jsonb null, add column if not exists "testimonials" jsonb null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_ad_page" drop column if exists "gallery", drop column if exists "blocks", drop column if exists "testimonials";`);
  }

}
