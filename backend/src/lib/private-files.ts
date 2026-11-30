/**
 * Files that are not for everyone, above all the admin's exports (customers, orders: names, phones, addresses).
 *
 * The local file provider puts "private" files in the same public folder as the product photos unless told otherwise, where
 * anyone with the address can read them. They are kept in this folder instead, which the server does not publish, and handed
 * out by `api/static/[key]` to a signed-in owner. "private" is also a folder the dev server does not watch.
 */
export const PRIVATE_UPLOAD_DIR = "private"

/** A private file's key as the file provider writes it: "private-<time>-<name>", with no folders in it. */
export const isPrivateKey = (key: unknown): key is string => typeof key === "string" && /^private-[A-Za-z0-9][A-Za-z0-9._-]*$/.test(key)
