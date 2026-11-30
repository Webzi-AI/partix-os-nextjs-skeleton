import Link from "next/link"

// 403: a valid viewer who may not see this page (`requireCustomer`, `pageFor("team")`).
export default function Forbidden() {
  return (
    <div className="py-16 text-center">
      <h1 className="font-heading text-2xl font-semibold">
        הדף הזה לא פתוח לך
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          חזרה לדף הבית
        </Link>
      </p>
    </div>
  )
}
