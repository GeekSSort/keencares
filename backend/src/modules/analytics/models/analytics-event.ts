import { Entity, PrimaryKey, Property, Index } from "@mikro-orm/core"

@Entity({ tableName: "kc_analytics_event" })
@Index({ properties: ["created_at"] })
@Index({ properties: ["session_id"] })
@Index({ properties: ["type"] })
@Index({ properties: ["order_id"] })
export class AnalyticsEvent {
  @PrimaryKey()
  id!: string

  @Property()
  session_id!: string

  @Property()
  type!: "page_view" | "add_to_cart" | "checkout_start" | "order_complete" | "product_view"

  @Property({ nullable: true })
  product_id?: string

  @Property({ nullable: true })
  variant_id?: string

  @Property({ nullable: true })
  order_id?: string

  @Property({ nullable: true, type: "integer" })
  value?: number

  @Property({ nullable: true, length: 2 })
  country_code?: string

  @Property({ nullable: true })
  city?: string

  @Property({ nullable: true, type: "double precision" })
  lat?: number

  @Property({ nullable: true, type: "double precision" })
  lng?: number

  @Property({ nullable: true })
  referrer?: string

  @Property({ nullable: true })
  utm_source?: string

  @Property({ nullable: true })
  utm_medium?: string

  @Property({ nullable: true })
  utm_campaign?: string

  @Property({ onCreate: () => new Date() })
  created_at!: Date
}