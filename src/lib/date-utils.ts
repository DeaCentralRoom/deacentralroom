import { format, parseISO, differenceInDays, addDays } from "date-fns";
import { it } from "date-fns/locale";

export const fmtDate = (d: string | Date | null | undefined, pattern = "dd MMM yyyy") => {
  if (!d) return "—";
  const date = typeof d === "string" ? parseISO(d) : d;
  return format(date, pattern, { locale: it });
};

export const fmtDateShort = (d: string | Date | null | undefined) => fmtDate(d, "dd/MM/yyyy");

export const fmtMoney = (n: number | null | undefined) => {
  const v = Number(n ?? 0);
  return new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(v);
};

export const nightsBetween = (checkIn: string, checkOut: string) => {
  return differenceInDays(parseISO(checkOut), parseISO(checkIn));
};

export const toISODate = (d: Date) => format(d, "yyyy-MM-dd");

export { addDays };