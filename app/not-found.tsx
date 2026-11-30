import Link from "next/link"

export default function NotFound() {
  return (
    <div className="py-16 text-center">
      <h1 className="font-heading text-2xl font-semibold">הדף לא נמצא</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        <Link href="/" className="underline underline-offset-4">
          חזרה לדף הבית
        </Link>
      </p>
    </div>
  )
}
