const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dateTime = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

export function formatMoney(cents) {
  return currency.format((Number(cents) || 0) / 100);
}

export function formatDate(value) {
  if (!value) return "Never";
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? "Unknown" : dateTime.format(date);
}

export function toIsoDateTime(value) {
  return value ? new Date(value).toISOString() : undefined;
}
