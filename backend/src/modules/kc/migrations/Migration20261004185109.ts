import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261004185109 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "kc_activity" ("id" text not null, "actor" text not null, "kind" text not null, "title" text not null, "detail" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "kc_activity_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_activity_actor" ON "kc_activity" ("actor") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_activity_kind" ON "kc_activity" ("kind") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_kc_activity_deleted_at" ON "kc_activity" ("deleted_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "kc_activity" cascade;`);
  }

}
