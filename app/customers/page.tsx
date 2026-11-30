import Link from "next/link"

import { PageHeader } from "@/components/page-header"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { listCustomers } from "@/lib/crm"
import { formatDate } from "@/lib/format"
import { customerHref } from "@/lib/links"
import { pageFor } from "@/lib/page-for"

// Every customer: the team only. A person from the customer portal gets 403.
export default async function CustomersPage() {
  await pageFor("team")
  const customers = await listCustomers()

  return (
    <>
      <PageHeader
        audience="team"
        title="לקוחות"
        description="כל הלקוחות ב-CRM."
      />
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>לקוח</TableHead>
            <TableHead>איש קשר</TableHead>
            <TableHead>עיר</TableHead>
            <TableHead>לקוח מאז</TableHead>
            <TableHead>מפתח</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {customers.map((customer) => (
            <TableRow key={customer.key}>
              <TableCell className="font-medium">
                <Link
                  href={customerHref(customer.key)}
                  className="underline-offset-4 hover:underline"
                >
                  <bdi>{customer.name}</bdi>
                </Link>
              </TableCell>
              <TableCell>
                <bdi>{customer.contactName}</bdi>
              </TableCell>
              <TableCell>
                <bdi>{customer.city}</bdi>
              </TableCell>
              <TableCell>{formatDate(customer.since)}</TableCell>
              <TableCell>
                <code
                  dir="ltr"
                  className="font-mono text-xs text-muted-foreground"
                >
                  {customer.key}
                </code>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </>
  )
}
