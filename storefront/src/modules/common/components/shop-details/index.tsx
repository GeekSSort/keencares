"use client"

import { createContext, useContext } from "react"
import { SHOP_BASE } from "@lib/site"
import type { ShopInfo } from "@lib/util/shop-details"

const ShopContext = createContext<ShopInfo>(SHOP_BASE)

export const ShopDetailsProvider = ({ shop, children }: { shop: ShopInfo; children: React.ReactNode }) => <ShopContext.Provider value={shop}>{children}</ShopContext.Provider>

/** The shop's contact details in a client component (server components call `getShopDetails()`). */
export const useShop = () => useContext(ShopContext)
