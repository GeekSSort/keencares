import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261003090016 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "kc_banner" drop constraint if exists "kc_banner_placement_check";`);

    this.addSql(`alter table if exists "kc_banner" alter column "placement" type text using ("placement"::text);`);
    this.addSql(`alter table if exists "kc_banner" alter column "placement" set default 'after_hero';`);
    // the two original placements become slots
    this.addSql(`update "kc_banner" set "placement" = 'after_hero' where "placement" = 'home_top';`);
    this.addSql(`update "kc_banner" set "placement" = 'after_best_sellers' where "placement" = 'home_middle';`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "kc_banner" alter column "placement" type text using ("placement"::text);`);
    this.addSql(`alter table if exists "kc_banner" alter column "placement" set default 'home_top';`);
    this.addSql(`update "kc_banner" set "placement" = case when "placement" = 'after_best_sellers' then 'home_middle' else 'home_top' end;`);
    this.addSql(`alter table if exists "kc_banner" add constraint "kc_banner_placement_check" check("placement" in ('home_top', 'home_middle'));`);
  }

}
