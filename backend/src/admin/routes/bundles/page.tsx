import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Plus, SquaresPlus } from "@medusajs/icons"
import { Badge, Button, Container, Table, Text } from "@medusajs/ui"
import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "react-router-dom"
import { Empty, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
import { listBundles, taka } from "../../lib/bundles"

const BundlesPage = () => {
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-bundles"], queryFn: listBundles })
  const bundles = data?.bundles ?? []
  return (
    <Container className="divide-y p-0">
      <PageHead title="Bundles" hint="Sell products together at a lower price. Bundles show on each product's page and at /bundles.">
        <Button size="small" onClick={() => navigate("/bundles/new")}><Plus /> New bundle</Button>
      </PageHead>
      {isError ? <LoadError what="bundles" onRetry={() => refetch()} /> : isLoading ? <RowsSkeleton /> : !bundles.length ? (
        <Empty title="No bundles yet" hint="Group products that are bought together, for example an immunity pack of vitamin C, D3 and zinc.">
          <Button size="small" variant="secondary" onClick={() => navigate("/bundles/new")}>Create a bundle</Button>
        </Empty>
      ) : (
      <Table>
        <Table.Header>
          <Table.Row>
            <Table.HeaderCell>Bundle</Table.HeaderCell>
            <Table.HeaderCell>Products</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Normal</Table.HeaderCell>
            <Table.HeaderCell className="text-right">Bundle price</Table.HeaderCell>
            <Table.HeaderCell>Status</Table.HeaderCell>
          </Table.Row>
        </Table.Header>
        <Table.Body>
          {bundles.map((b) => (
            <Table.Row key={b.id} className="cursor-pointer" onClick={() => navigate(`/bundles/${b.id}`)}>
              <Table.Cell><Text size="small" weight="plus">{b.title}</Text><Text size="xsmall" className="text-ui-fg-muted">/bundles/{b.handle}</Text></Table.Cell>
              <Table.Cell>
                <div className="flex -space-x-2">
                  {(b.priced?.lines || []).map((l, i) => l.thumbnail ? <img key={i} src={l.thumbnail} alt={l.title} title={l.title} className="h-8 w-8 rounded-md border-2 border-ui-bg-base bg-white object-contain" /> : null)}
                </div>
              </Table.Cell>
              <Table.Cell className="text-right tabular-nums text-ui-fg-subtle">{b.priced ? taka(b.priced.original_total) : "–"}</Table.Cell>
              <Table.Cell className="text-right tabular-nums">{b.priced ? <><span className="font-semibold">{taka(b.priced.bundle_total)}</span> <Badge size="2xsmall" color="green">−{b.priced.saving_percent}%</Badge></> : <Text size="xsmall" className="text-ui-fg-error">A product is missing</Text>}</Table.Cell>
              <Table.Cell>
                <Badge size="2xsmall" color={b.active ? "green" : "grey"}>{b.active ? "Active" : "Off"}</Badge>
                {b.priced && !b.priced.available && <Badge size="2xsmall" color="orange" className="ml-1">Out of stock</Badge>}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Bundles", icon: SquaresPlus })
export default BundlesPage
