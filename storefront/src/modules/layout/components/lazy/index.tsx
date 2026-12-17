"use client"

import dynamic from "next/dynamic"

/**
 * Pieces that do nothing until after the page is up (the install prompt, pull to refresh, the promo popup, the agent tools) load in
 * their own chunks after hydration, instead of making every page's first download bigger. `ssr: false` is only allowed in a client
 * file, which is why they are wrapped here; none of them draws anything on the server.
 */
export const LazyPwa = dynamic(() => import("@modules/layout/components/app-shell/pwa"), { ssr: false })
export const LazyPullToRefresh = dynamic(() => import("@modules/layout/components/app-shell/pull-to-refresh"), { ssr: false })
export const LazyPromoPopup = dynamic(() => import("@modules/layout/components/promo-popup"), { ssr: false })
export const LazyWebMcp = dynamic(() => import("@modules/layout/components/webmcp"), { ssr: false })
export const LazyPhotoGuard = dynamic(() => import("@modules/layout/components/photo-guard"), { ssr: false })
export const LazyNavProgress = dynamic(() => import("@modules/layout/components/nav-progress"), { ssr: false })
export const LazyAddedToast = dynamic(() => import("@modules/layout/components/added-toast"), { ssr: false })
