import Link from "next/link"
import { ArrowLeft, Users } from "lucide-react"

import { PageHeader } from "@/components/page-header"
import { buttonVariants } from "@/components/ui/button"
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getCustomer, listCustomers, type Customer } from "@/lib/crm"
import { customerHref } from "@/lib/links"
import { pageFor } from "@/lib/page-for"
import { mayViewCustomer } from "@/lib/viewer-core"

// Home. The team sees every customer; a person from the customer portal sees only theirs.
export default async function HomePage() {
  const viewer = await pageFor("customer")

  // Which customers to list comes from the viewer, never from the URL.
  const customers: Customer[] =
    viewer.kind === "team"
      ? await listCustomers()
      : (
          await Promise.all(
            viewer.customers
              .filter((key) => mayViewCustomer(viewer, key))
              .map(getCustomer)
          )
        ).filter((customer): customer is Customer => customer !== null)

  return (
    <>
      <PageHeader
        audience="customer"
        title={
          viewer.kind === "team" ? (
            "בית"
          ) : (
            <>
              שלום, <bdi>{viewer.name}</bdi>
            </>
          )
        }
        description={
          viewer.kind === "team"
            ? "כל הלקוחות. הצוות רואה הכול."
            : "הדפים של הלקוחות שלך."
        }
      />

      {viewer.kind === "team" ? (
        <div className="mb-6">
          <Link
            href="/customers"
            className={buttonVariants({ variant: "outline" })}
          >
            <Users data-icon="inline-start" />
            רשימת הלקוחות
          </Link>
        </div>
      ) : null}

      {customers.length === 0 ? (
        <Card>
          <CardHeader>
            <CardTitle>אין כאן לקוחות עדיין</CardTitle>
            <CardDescription>
              {viewer.kind === "team"
                ? "הלקוחות יופיעו כאן כשה-CRM יחובר."
                : "לא שויכו אליך לקוחות. פנו לצוות."}
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {customers.map((customer) => (
            <li key={customer.key}>
              <Link
                href={customerHref(customer.key)}
                className="group block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                <Card className="transition-colors group-hover:bg-muted/50">
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between gap-2">
                      <bdi>{customer.name}</bdi>
                      <ArrowLeft className="size-4 text-muted-foreground ltr:rotate-180 rtl:rotate-0" />
                    </CardTitle>
                    <CardDescription>
                      <bdi>{customer.contactName}</bdi> ·{" "}
                      <bdi>{customer.city}</bdi>
                    </CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
