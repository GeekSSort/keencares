/** The classes of a Top Products row, shared by the server page (the first tab) and the tabs component (the tabs loaded on demand), so both look the same. */
// phones scroll all of the tab's products; wide screens show one row (4 columns, 5 from 1280px)
export const TAB_LIST =
  "-mx-4 flex scroll-px-4 snap-x gap-3 overflow-x-auto px-4 no-scrollbar xsmall:-mx-6 xsmall:scroll-px-6 xsmall:px-6 small:mx-0 small:grid small:grid-cols-4 small:gap-4 small:overflow-visible small:px-0 small:[&>li:nth-child(n+5)]:hidden medium:grid-cols-5 medium:[&>li:nth-child(5)]:flex"
export const TAB_ITEM = "flex w-[44%] shrink-0 snap-start xsmall:w-[38%] small:w-auto"
