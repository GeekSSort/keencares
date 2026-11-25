"use client"

import { FREE_DELIVERY_OVER } from "@lib/util/cart-groups"
import { createContext, useContext } from "react"

const Ctx = createContext<number | null>(null)

/** Hands the free-delivery amount (whole taka, 0 = none) the owner set in the admin to every client component below it. */
export function FreeDeliveryProvider({ over, children }: { over: number; children: React.ReactNode }) {
  return <Ctx value={over}>{children}</Ctx>
}

/** The free-delivery amount to show. Without a provider (a test, a page outside the shop layouts) it is the one built into the page. */
export function useFreeDeliveryOver(): number {
  return useContext(Ctx) ?? FREE_DELIVERY_OVER
}
