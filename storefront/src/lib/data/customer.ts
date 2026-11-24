"use server"

import { sdk } from "@lib/config"
import { divisionOf, normalizeBdPhone } from "@lib/util/bd-districts"
import medusaError from "@lib/util/medusa-error"
import { getT } from "@lib/i18n/server"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeAuthToken,
  removeCartId,
  setAuthToken,
} from "./cookies"
import { publicPath } from "@lib/util/country-path"

export const retrieveCustomer =
  async (): Promise<HttpTypes.StoreCustomer | null> => {
    const authHeaders = await getAuthHeaders()

    // getAuthHeaders() returns {} for a visitor with no sign-in cookie (an object is always truthy), so test for the token itself:
    // otherwise every anonymous page view makes a /store/customers/me call that is certain to fail
    if (!("authorization" in authHeaders)) return null

    const headers = {
      ...authHeaders,
    }

    const next = {
      ...(await getCacheOptions("customers")),
    }

    return await sdk.client
      .fetch<{ customer: HttpTypes.StoreCustomer }>(`/store/customers/me`, {
        method: "GET",
        query: {
          fields: "*orders",
        },
        headers,
        next,
        // per-person data is never kept by Next: the cache tag depends on the 24 h `_medusa_cache_id` cookie, and once that rotated a revalidate missed the old entry
        cache: "no-store",
      })
      .then(({ customer }) => customer)
      .catch(() => null)
  }

export const updateCustomer = async (body: HttpTypes.StoreUpdateCustomer) => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  const updateRes = await sdk.store.customer
    .update(body, {}, headers)
    .then(({ customer }) => customer)
    .catch(medusaError)

  const cacheTag = await getCacheTag("customers")
  revalidateTag(cacheTag, { expire: 0 })

  return updateRes
}

export async function signup(_currentState: unknown, formData: FormData) {
  const password = formData.get("password") as string
  // a single "name" box is split into first and last name; the starter's two boxes still work
  const [firstOfName, ...restOfName] = ((formData.get("name") as string) || "").trim().split(/\s+/)
  const phone = normalizeBdPhone((formData.get("phone") as string) || "")
  const customerForm = {
    email: ((formData.get("email") as string) || "").trim().toLowerCase(),
    first_name: ((formData.get("first_name") as string) || firstOfName || "").trim(),
    last_name: ((formData.get("last_name") as string | null) ?? restOfName.join(" ")).trim(),
    ...(phone ? { phone } : {}),
  }

  try {
    const token = await sdk.auth.register("customer", "emailpass", {
      email: customerForm.email,
      password: password,
    })

    await setAuthToken(token as string)

    const headers = {
      ...(await getAuthHeaders()),
    }

    const { customer: createdCustomer } = await sdk.store.customer.create(
      customerForm,
      {},
      headers
    )

    const loginToken = await sdk.auth.login("customer", "emailpass", {
      email: customerForm.email,
      password,
    })

    await setAuthToken(loginToken as string)

    const customerCacheTag = await getCacheTag("customers")
    revalidateTag(customerCacheTag, { expire: 0 })

    await transferCart()

    return createdCustomer
  } catch (error: any) {
    return error.toString()
  }
}

export async function login(_currentState: unknown, formData: FormData) {
  const email = formData.get("email") as string
  const password = formData.get("password") as string

  try {
    await sdk.auth
      .login("customer", "emailpass", { email, password })
      .then(async (token) => {
        await setAuthToken(token as string)
        const customerCacheTag = await getCacheTag("customers")
        revalidateTag(customerCacheTag, { expire: 0 })
      })
  } catch (error: any) {
    return error.toString()
  }

  try {
    await transferCart()
  } catch (error: any) {
    return error.toString()
  }
}

export async function signout(countryCode: string) {
  await sdk.auth.logout()

  await removeAuthToken()

  const customerCacheTag = await getCacheTag("customers")
  revalidateTag(customerCacheTag, { expire: 0 })

  await removeCartId()

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag, { expire: 0 })

  redirect(publicPath(countryCode, "/account"))
}

export async function transferCart() {
  const cartId = await getCartId()

  if (!cartId) {
    return
  }

  const headers = await getAuthHeaders()

  await sdk.store.cart.transferCart(cartId, {}, headers)

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag, { expire: 0 })
}


/** The saved-address form (name, mobile, address, district) as a Medusa address, in the same shape checkout writes. */
const bdAddress = async (formData: FormData) => {
  const phone = normalizeBdPhone(formData.get("phone") as string)
  if (!phone) return { error: (await getT())("Enter an 11-digit mobile number, e.g. 01712345678.", "11 সংখ্যার মোবাইল নম্বর দিন, যেমন 01712345678।") }
  const district = ((formData.get("city") as string) || "").trim()
  return {
    first_name: ((formData.get("first_name") as string) || "").trim(),
    last_name: ((formData.get("last_name") as string) || "").trim(),
    address_1: ((formData.get("address_1") as string) || "").trim(),
    city: district,
    province: divisionOf(district),
    postal_code: "",
    country_code: "bd",
    phone,
  }
}

export const addCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const isDefaultBilling = (currentState.isDefaultBilling as boolean) || false
  const isDefaultShipping = (currentState.isDefaultShipping as boolean) || false

  const fields = await bdAddress(formData)
  if ("error" in fields) return { success: false, error: fields.error }
  const address = { ...fields, is_default_billing: isDefaultBilling, is_default_shipping: isDefaultShipping }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .createAddress(address, {}, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const deleteCustomerAddress = async (
  addressId: string
): Promise<void> => {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.customer
    .deleteAddress(addressId, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}

export const updateCustomerAddress = async (
  currentState: Record<string, unknown>,
  formData: FormData
): Promise<any> => {
  const addressId =
    (currentState.addressId as string) || (formData.get("addressId") as string)

  if (!addressId) {
    return { success: false, error: "Address ID is required" }
  }

  const address = await bdAddress(formData)
  if ("error" in address) return { success: false, addressId, error: address.error }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.customer
    .updateAddress(addressId, address, {}, headers)
    .then(async () => {
      const customerCacheTag = await getCacheTag("customers")
      revalidateTag(customerCacheTag, { expire: 0 })
      return { success: true, error: null }
    })
    .catch((err) => {
      return { success: false, error: err.toString() }
    })
}
