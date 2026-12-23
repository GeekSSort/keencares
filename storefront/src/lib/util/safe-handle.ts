/**
 * A web address segment we are willing to publish in the sitemap: letters, digits, "-" and "_" only. Brand handles come from the
 * admin and once held "/Himalaya" (a slash in front) and "21st Century" (a space); both answered 404 although the sitemap listed them.
 */
export const isSafeHandle = (handle: string | null | undefined): handle is string => !!handle && /^[a-z0-9][a-z0-9_-]*$/i.test(handle)
