import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Plus, SquaresPlus } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { listBundles, taka } from "../../lib/bundles"

const BundlesPage = () => {
  const navigate = useNavigate()
  const { data, isLoading } = useQuery({ queryKey: ["kc-bundles"], queryFn: listBundles })
  const bundles = data?.bundles ?? []
  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Bundles</Heading>
          <Text size="small" className="text-ui-fg-subtle">Sell products together at a lower price. Bundles show on each product's page and at /bundles.</Text>
        </div>
        <Button size="small" onClick={() => navigate("/bundles/new")}><Plus /> New bundle</Button>
      </div>
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Bundle</Table.HeaderCell>
            <Table.HeaderCell>Products</Table.HeaderCell>
            <Table.HeaderCell>Normal</Table.HeaderCell>
            <Table.HeaderCell>Bundle price</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {!isLoading && !bundles.length && (
            <Table.Row><Table.Cell {...({ colSpan: 5 } as any)}><Text size="small" className="py-8 text-center text-ui-fg-muted">No bundles yet. Create one — e.g. "Immunity pack: Vitamin C + D3 + Zinc".</Text></Table.Cell></Table.Row>
          )}
          {bundles.map((b) => (
            <Table.Row key={b.id} className="cursor-pointer" onClick={() => navigate(`/bundles/${b.id}`)}>
              <Table.Cell><Text size="small" weight="plus">{b.title}</Text><Text size="xsmall" className="text-ui-fg-muted">/bundles/{b.handle}</Text></Table.Cell>
              <Table.Cell>
                <div className="flex -space-x-2">
                  {(b.priced?.lines || []).map((l, i) => l.thumbnail ? <img key={i} src={l.thumbnail} className="h-8 w-8 rounded-full border-2 border-white bg-white object-contain" /> : null)}
                </div>
              </Table.Cell>
              <Table.Cell>{b.priced ? taka(b.priced.original_total) : "–"}</Table.Cell>
              <Table.Cell>{b.priced ? <><b>{taka(b.priced.bundle_total)}</b> <Badge size="2xsmall" color="green">−{b.priced.saving_percent}%</Badge></> : <Text size="xsmall" className="text-ui-fg-error">A product is missing</Text>}</Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall" color={b.active ? "green" : "grey"}>{b.active ? "Active" : "Off"}</Badge>
                {b.priced && !b.priced.available && <Badge size="2xsmall" color="orange" className="ml-1">Out of stock</Badge>}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Bundles", icon: SquaresPlus })
export default BundlesPage
