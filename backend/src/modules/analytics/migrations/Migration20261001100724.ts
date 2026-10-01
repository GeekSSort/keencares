import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261001100724 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_analytics_event" ("id" varchar(255) not null, "session_id" varchar(255) not null, "type" varchar(255) not null, "product_id" varchar(255) null, "variant_id" varchar(255) null, "order_id" varchar(255) null, "value" int null, "country_code" varchar(2) null, "city" varchar(255) null, "lat" double precision null, "lng" double precision null, "referrer" varchar(255) null, "utm_source" varchar(255) null, "utm_medium" varchar(255) null, "utm_campaign" varchar(255) null, "created_at" timestamptz not null, constraint "kc_analytics_event_pkey" primary key ("id"));`);
    this.addSql(`create index if not exists "kc_analytics_event_order_id_index" on "kc_analytics_event" ("order_id");`);
    this.addSql(`create index if not exists "kc_analytics_event_type_index" on "kc_analytics_event" ("type");`);
    this.addSql(`create index if not exists "kc_analytics_event_session_id_index" on "kc_analytics_event" ("session_id");`);
    this.addSql(`create index if not exists "kc_analytics_event_created_at_index" on "kc_analytics_event" ("created_at");`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_analytics_event" cascade;`);
  }

}
