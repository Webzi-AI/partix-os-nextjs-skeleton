const dateFormat = new Intl.DateTimeFormat("he-IL", {
  dateStyle: "medium",
  timeZone: "Asia/Jerusalem",
})
const moneyFormat = new Intl.NumberFormat("he-IL", {
  style: "currency",
  currency: "ILS",
  maximumFractionDigits: 0,
})

export const formatDate = (iso: string) => dateFormat.format(new Date(iso))
export const formatMoney = (amount: number) => moneyFormat.format(amount)
