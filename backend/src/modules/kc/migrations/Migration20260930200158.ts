import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260930200158 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_support_ticket" drop constraint if exists "kc_support_ticket_number_unique";`);
    this.addSql(`create table if not exists "kc_otp_code" ("id" text not null, "phone" text not null, "code_hash" text not null, "expires_at" timestamptz not null, "attempts" integer not null default 0, "used_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_otp_code_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_otp_code_phone" ON "kc_otp_code" ("phone") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_otp_code_deleted_at" ON "kc_otp_code" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kc_popup" ("id" text not null, "name" text not null, "active" boolean not null default false, "trigger" text check ("trigger" in ('delay', 'exit_intent', 'after_order')) not null default 'delay', "delay_seconds" integer not null default 6, "pages" jsonb null, "frequency_days" integer not null default 7, "headline" text not null, "body" text null, "image" text null, "code" text null, "cta_label" text null, "cta_url" text null, "theme" text check ("theme" in ('green', 'lime', 'rose', 'sky', 'sun', 'cobalt', 'ink')) not null default 'green', "starts_at" timestamptz null, "ends_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_popup_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_popup_deleted_at" ON "kc_popup" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kc_review" ("id" text not null, "product_id" text not null, "customer_id" text null, "order_id" text null, "name" text not null, "rating" integer not null, "title" text null, "body" text null, "verified" boolean not null default false, "status" text check ("status" in ('published', 'hidden')) not null default 'published', "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_review_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_review_product_id" ON "kc_review" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_review_deleted_at" ON "kc_review" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kc_stock_alert" ("id" text not null, "product_id" text not null, "variant_id" text null, "phone" text not null, "notified_at" timestamptz null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_stock_alert_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_stock_alert_product_id" ON "kc_stock_alert" ("product_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_stock_alert_deleted_at" ON "kc_stock_alert" ("deleted_at") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "kc_support_ticket" ("id" text not null, "number" text not null, "name" text not null, "phone" text not null, "email" text null, "order_number" text null, "topic" text check ("topic" in ('order', 'delivery', 'product', 'refund', 'other')) not null default 'other', "message" text not null, "status" text check ("status" in ('open', 'resolved')) not null default 'open', "due_at" timestamptz not null, "resolved_at" timestamptz null, "staff_note" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_support_ticket_pkey" primary key ("id"));`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_kc_support_ticket_number_unique" ON "kc_support_ticket" ("number") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_support_ticket_deleted_at" ON "kc_support_ticket" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_otp_code" cascade;`);

    this.addSql(`drop table if exists "kc_popup" cascade;`);

    this.addSql(`drop table if exists "kc_review" cascade;`);

    this.addSql(`drop table if exists "kc_stock_alert" cascade;`);

    this.addSql(`drop table if exists "kc_support_ticket" cascade;`);
  }

}
