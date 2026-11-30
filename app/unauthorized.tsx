// 401: no valid viewer (`getViewer()`). The guard usually answers first, with plain text.
export default function Unauthorized() {
  return (
    <div className="py-16 text-center">
      <h1 className="font-heading text-2xl font-semibold">אין גישה</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        צריך להתחבר כדי לראות את הדף הזה.
      </p>
    </div>
  )
}
