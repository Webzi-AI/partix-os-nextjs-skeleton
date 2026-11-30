import { notFound } from "next/navigation"

import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  getCustomer,
  listCustomerRecords,
  type CustomerRecord,
} from "@/lib/crm"
import { formatDate, formatMoney } from "@/lib/format"
import { pageFor } from "@/lib/page-for"
import { requireCustomer } from "@/lib/viewer"

const KIND: Record<CustomerRecord["kind"], string> = {
  order: "הזמנה",
  invoice: "חשבונית",
  ticket: "פנייה",
}

const STATUS: Record<
  CustomerRecord["status"],
  { label: string; variant: "secondary" | "outline" | "destructive" }
> = {
  open: { label: "פתוח", variant: "outline" },
  done: { label: "הושלם", variant: "secondary" },
  late: { label: "באיחור", variant: "destructive" },
}

// One customer's page: open to the team and to that customer's own people.
export default async function CustomerPage({
  params,
}: {
  params: Promise<{ key: string }>
}) {
  await pageFor("customer")

  // The key in the URL is what the visitor typed: check it against the viewer FIRST.
  const { key: raw } = await params
  let key: string
  try {
    key = decodeURIComponent(raw)
  } catch {
    notFound()
  }
  await requireCustomer(key)

  // Only now read the customer's data.
  const customer = await getCustomer(key)
  if (customer === null) notFound()
  const records = await listCustomerRecords(key)

  return (
    <>
      <PageHeader
        audience="customer"
        title={<bdi>{customer.name}</bdi>}
        description={
          <>
            <bdi>{customer.contactName}</bdi> · <bdi>{customer.city}</bdi> ·
            לקוח מאז {formatDate(customer.since)}
          </>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>רשומות</CardTitle>
        </CardHeader>
        <CardContent>
          {records.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              אין רשומות ללקוח הזה.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>תאריך</TableHead>
                  <TableHead>סוג</TableHead>
                  <TableHead>נושא</TableHead>
                  <TableHead>סכום</TableHead>
                  <TableHead>מצב</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {records.map((record) => (
                  <TableRow key={record.id}>
                    <TableCell>{formatDate(record.date)}</TableCell>
                    <TableCell>{KIND[record.kind]}</TableCell>
                    <TableCell>
                      <bdi>{record.title}</bdi>
                    </TableCell>
                    <TableCell>
                      {record.amount === undefined
                        ? "—"
                        : formatMoney(record.amount)}
                    </TableCell>
                    <TableCell>
                      <Badge variant={STATUS[record.status].variant}>
                        {STATUS[record.status].label}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </>
  )
}
