import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminProductCategory, DetailWidgetProps } from "@medusajs/framework/types"
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { handleFor } from "../lib/handle"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

type Child = { id: string; name: string; handle: string; rank?: number | null; is_active?: boolean }

/**
 * Product category page: the category's subcategories and a box to add one. Medusa's own page shows "Children" but has no button for
 * it (a subcategory is made by dragging in the Create form's ranking step). The shop shows one level only: a category's page and its
 * dropdown list its subcategories, so a subcategory itself gets no box here.
 */
const CategorySubcategories = ({ data }: DetailWidgetProps<AdminProductCategory>) => {
  const t = useT()
  const qc = useQueryClient()
  const [name, setName] = useState("")
  const isChild = !!data.parent_category_id
  const key = ["kc-subcategories", data.id]
  const { data: kids } = useQuery({
    queryKey: key,
    enabled: !isChild,
    queryFn: () => sdk.admin.productCategory.list({ parent_category_id: data.id, limit: 100, fields: "id,name,handle,rank,is_active" } as any) as Promise<{ product_categories: Child[] }>,
  })
  const list = [...(kids?.product_categories ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
  const clean = name.trim().replace(/\s+/g, " ")
  const clash = list.some((c) => c.name.toLowerCase() === clean.toLowerCase())

  const add = useMutation({
    mutationFn: () =>
      sdk.admin.productCategory.create({
        name: clean,
        handle: handleFor(clean, `sub-${Date.now().toString(36)}`),
        parent_category_id: data.id,
        is_active: true,
        is_internal: false,
      } as any),
    onSuccess: () => {
      toast.success(t(`"${clean}" added under ${data.name}`, `${data.name}-এর নিচে "${clean}" যোগ হয়েছে`), { description: t("The shop shows it within a minute.", "দোকানে এক মিনিটের মধ্যে দেখা যাবে।") })
      setName("")
      // this list, and Medusa's own "Children" row and category list (their query keys all start with "product_categories")
      qc.invalidateQueries({ queryKey: key })
      qc.invalidateQueries({ predicate: (q) => String(q.queryKey[0]).includes("categor") })
    },
    onError: (e: any) => toast.error(t("Not added", "যোগ হয়নি"), { description: e.message }),
  })

  if (isChild) {
    return (
      <Container className="px-6 py-4">
        <Heading level="h2"><T en="Subcategories" bn="সাব-ক্যাটাগরি" /></Heading>
        <Text size="small" className="mt-1 text-ui-fg-subtle">
          <T en="This is a subcategory. The shop shows one level only, so subcategories are added on the main category's page." bn="এটি একটি সাব-ক্যাটাগরি। দোকানে শুধু এক স্তর দেখায়, তাই সাব-ক্যাটাগরি যোগ করুন মূল ক্যাটাগরির পেজে।" />
        </Text>
      </Container>
    )
  }

  return (
    <Container className="space-y-4 px-6 py-4">
      <div>
        <Heading level="h2"><T en="Subcategories" bn="সাব-ক্যাটাগরি" /></Heading>
        <Text size="small" className="text-ui-fg-subtle">
          <T
            en="Smaller groups inside this category, for example Vitamins inside Supplements. They show on this category's page and in its menu on the shop."
            bn="এই ক্যাটাগরির ভেতরের ছোট ভাগ, যেমন সাপ্লিমেন্টসের ভেতরে ভিটামিন। দোকানে এই ক্যাটাগরির পেজে আর মেনুতে দেখাবে।"
          />
        </Text>
      </div>
      {list.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {list.map((c) => (
            <li key={c.id}>
              <Link to={`/categories/${c.id}`} className="flex items-center justify-between px-3 py-2 txt-compact-small hover:bg-ui-bg-base-hover">
                <span>{c.name}</span>
                <span className="text-ui-fg-muted">{c.is_active === false ? t("Hidden", "লুকানো") : `/${c.handle}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          if (clean && !clash) add.mutate()
        }}
      >
        <div className="space-y-1">
          <Label htmlFor="sub-name" size="small"><T en="Add a subcategory" bn="সাব-ক্যাটাগরি যোগ করুন" /></Label>
          <Input id="sub-name" className="w-64" placeholder={t("For example: Vitamins", "যেমন: ভিটামিন")} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <Button type="submit" disabled={!clean || clash} isLoading={add.isPending}><T en="Add" bn="যোগ করুন" /></Button>
      </form>
      {clash && <Text size="xsmall" className="text-ui-fg-error"><T en="There is a subcategory with this name already." bn="এই নামে একটি সাব-ক্যাটাগরি আগেই আছে।" /></Text>}
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "product_category.details.side.after" })
export default CategorySubcategories
