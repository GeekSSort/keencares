import { lazy, type ComponentType } from "react"

/**
 * `lazy()` for a screen part that should be its own download (a text editor, a map). Write the path with `.js` at the end: the
 * type-check of the backend reads these files as modules of a different kind and wants that, and Vite finds the `.tsx` file by itself.
 * The `unknown` is there for the same reason: the type-check sees the other module's default export wrapped one level deeper than it is.
 * Say what the part's props are in the angle brackets and they are checked where it is used.
 */
export const lazyPart = <P extends object>(load: () => Promise<unknown>) => lazy(load as () => Promise<{ default: ComponentType<P> }>)
