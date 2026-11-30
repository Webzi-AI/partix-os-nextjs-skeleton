// The company's CRM (our legacy CRM), behind one small typed adapter.
//
// A STUB for now: it answers with sample data. The real calls are written later, as work
// items in the project, behind these same functions, with the key from `CRM_API_KEY`
// (a project secret in Partix OS: never in the repository, never printed).
//
// The adapter trusts its caller: it does NOT check who is asking. Every caller first gets
// the viewer and checks the customer (`requireCustomer(key)` in `lib/viewer.ts`), then calls
// in here. Keep this file free of Next.js and of viewers so it stays easy to replace.
import "server-only"

/** A customer's key: the CRM's id for them, the same key Partix OS's Sharing tab holds. */
export type CustomerKey = string

export type Customer = {
  key: CustomerKey
  name: string
  contactName: string
  city: string
  /** ISO date the customer joined. */
  since: string
}

export type CustomerRecord = {
  id: string
  customerKey: CustomerKey
  /** ISO date. */
  date: string
  kind: "order" | "invoice" | "ticket"
  title: string
  /** In shekels, when the record has an amount. */
  amount?: number
  status: "open" | "done" | "late"
}

const SAMPLE_CUSTOMERS: Customer[] = [
  {
    key: "crm:acme",
    name: "אקמה תעשיות",
    contactName: "דנה כהן",
    city: "תל אביב",
    since: "2021-03-14",
  },
  {
    key: "crm:globex",
    name: "גלובקס בע״מ",
    contactName: "יוסי לוי",
    city: "חיפה",
    since: "2022-09-01",
  },
  {
    key: "crm:initech",
    name: "איניטק",
    contactName: "מיכל אברהם",
    city: "באר שבע",
    since: "2024-01-22",
  },
]

const SAMPLE_RECORDS: CustomerRecord[] = [
  {
    id: "r-1001",
    customerKey: "crm:acme",
    date: "2026-11-02",
    kind: "order",
    title: "הזמנת חלקי חילוף",
    amount: 12450,
    status: "done",
  },
  {
    id: "r-1002",
    customerKey: "crm:acme",
    date: "2026-11-18",
    kind: "invoice",
    title: "חשבונית נובמבר",
    amount: 12450,
    status: "open",
  },
  {
    id: "r-1003",
    customerKey: "crm:acme",
    date: "2026-11-25",
    kind: "ticket",
    title: "שאלה על מועד אספקה",
    status: "open",
  },
  {
    id: "r-2001",
    customerKey: "crm:globex",
    date: "2026-10-30",
    kind: "order",
    title: "הזמנה שנתית",
    amount: 88000,
    status: "done",
  },
  {
    id: "r-2002",
    customerKey: "crm:globex",
    date: "2026-11-10",
    kind: "invoice",
    title: "חשבונית אוקטובר",
    amount: 88000,
    status: "late",
  },
  {
    id: "r-3001",
    customerKey: "crm:initech",
    date: "2026-11-20",
    kind: "ticket",
    title: "בקשה להצעת מחיר",
    status: "open",
  },
]

/** One customer, or null when the CRM does not know the key. */
export async function getCustomer(key: CustomerKey): Promise<Customer | null> {
  return SAMPLE_CUSTOMERS.find((customer) => customer.key === key) ?? null
}

/** A customer's records, newest first. */
export async function listCustomerRecords(
  key: CustomerKey
): Promise<CustomerRecord[]> {
  return SAMPLE_RECORDS.filter((record) => record.customerKey === key).sort(
    (a, b) => b.date.localeCompare(a.date)
  )
}

/** Every customer. For team pages only (`pageFor("team")`). */
export async function listCustomers(): Promise<Customer[]> {
  return [...SAMPLE_CUSTOMERS]
}
