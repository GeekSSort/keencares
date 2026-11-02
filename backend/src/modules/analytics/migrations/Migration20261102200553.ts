import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261102200553 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "kc_analytics_event_order_id_index";`);
    this.addSql(`drop index if exists "kc_analytics_event_type_index";`);
    this.addSql(`drop index if exists "kc_analytics_event_session_id_index";`);
    this.addSql(`drop index if exists "kc_analytics_event_created_at_index";`);

    this.addSql(`alter table if exists "kc_analytics_event" add column if not exists "updated_at" timestamptz not null default now(), add column if not exists "deleted_at" timestamptz null;`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "id" type text using ("id"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "session_id" type text using ("session_id"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "type" type text using ("type"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "product_id" type text using ("product_id"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "variant_id" type text using ("variant_id"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "order_id" type text using ("order_id"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "country_code" type text using ("country_code"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "city" type text using ("city"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "lat" type real using ("lat"::real);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "lng" type real using ("lng"::real);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "referrer" type text using ("referrer"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "utm_source" type text using ("utm_source"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "utm_medium" type text using ("utm_medium"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "utm_campaign" type text using ("utm_campaign"::text);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "created_at" type timestamptz using ("created_at"::timestamptz);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "created_at" set default now();`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_analytics_event_deleted_at" ON "kc_analytics_event" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_analytics_event_created_at" ON "kc_analytics_event" ("created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_analytics_event_session_id" ON "kc_analytics_event" ("session_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_analytics_event_type" ON "kc_analytics_event" ("type") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_analytics_event_order_id" ON "kc_analytics_event" ("order_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_kc_analytics_event_deleted_at";`);
    this.addSql(`drop index if exists "IDX_kc_analytics_event_created_at";`);
    this.addSql(`drop index if exists "IDX_kc_analytics_event_session_id";`);
    this.addSql(`drop index if exists "IDX_kc_analytics_event_type";`);
    this.addSql(`drop index if exists "IDX_kc_analytics_event_order_id";`);
    this.addSql(`alter table if exists "kc_analytics_event" drop column if exists "updated_at", drop column if exists "deleted_at";`);

    this.addSql(`alter table if exists "kc_analytics_event" alter column "id" type varchar(255) using ("id"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "session_id" type varchar(255) using ("session_id"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "type" type varchar(255) using ("type"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "product_id" type varchar(255) using ("product_id"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "variant_id" type varchar(255) using ("variant_id"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "order_id" type varchar(255) using ("order_id"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "country_code" type varchar(2) using ("country_code"::varchar(2));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "city" type varchar(255) using ("city"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "lat" type double precision using ("lat"::double precision);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "lng" type double precision using ("lng"::double precision);`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "referrer" type varchar(255) using ("referrer"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "utm_source" type varchar(255) using ("utm_source"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "utm_medium" type varchar(255) using ("utm_medium"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "utm_campaign" type varchar(255) using ("utm_campaign"::varchar(255));`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "created_at" drop default;`);
    this.addSql(`alter table if exists "kc_analytics_event" alter column "created_at" type timestamptz using ("created_at"::timestamptz);`);
    this.addSql(`create index if not exists "kc_analytics_event_order_id_index" on "kc_analytics_event" ("order_id");`);
    this.addSql(`create index if not exists "kc_analytics_event_type_index" on "kc_analytics_event" ("type");`);
    this.addSql(`create index if not exists "kc_analytics_event_session_id_index" on "kc_analytics_event" ("session_id");`);
    this.addSql(`create index if not exists "kc_analytics_event_created_at_index" on "kc_analytics_event" ("created_at");`);
  }

}
