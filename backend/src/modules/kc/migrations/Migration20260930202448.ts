import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260930202448 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_review" drop constraint if exists "kc_review_status_check";`);

    this.addSql(`alter table if exists "kc_review" add column if not exists "phone" text null, add column if not exists "images" jsonb null, add column if not exists "helpful" integer not null default 0, add column if not exists "reply" text null;`);
    this.addSql(`alter table if exists "kc_review" alter column "status" type text using ("status"::text);`);
    this.addSql(`alter table if exists "kc_review" alter column "status" set default 'pending';`);
    this.addSql(`alter table if exists "kc_review" add constraint "kc_review_status_check" check("status" in ('pending', 'published', 'hidden'));`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_review" drop constraint if exists "kc_review_status_check";`);

    this.addSql(`alter table if exists "kc_review" drop column if exists "phone", drop column if exists "images", drop column if exists "helpful", drop column if exists "reply";`);

    this.addSql(`alter table if exists "kc_review" alter column "status" type text using ("status"::text);`);
    this.addSql(`alter table if exists "kc_review" alter column "status" set default 'published';`);
    this.addSql(`alter table if exists "kc_review" add constraint "kc_review_status_check" check("status" in ('published', 'hidden'));`);
  }

}
