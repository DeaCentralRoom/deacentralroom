import { createFileRoute } from "@tanstack/react-router";
import { ReservationForm } from "@/components/ReservationForm";
import { z } from "zod";

const search = z.object({
  room: z.string().optional(),
  date: z.string().optional(),
  check_in: z.string().optional(),
  check_out: z.string().optional(),
  adults: z.coerce.number().optional(),
  children: z.coerce.number().optional(),
  total: z.coerce.number().optional(),
  tax: z.coerce.number().optional(),
  guest_name: z.string().optional(),
  guest_email: z.string().optional(),
  guest_phone: z.string().optional(),
  language: z.string().optional(),
  quote_id: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/reservations/new")({
  validateSearch: search,
  component: NewReservation,
});

function NewReservation() {
  const s = Route.useSearch();
  const [first, ...rest] = (s.guest_name ?? "").trim().split(/\s+/).filter(Boolean);
  const last = rest.join(" ");
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h2 className="text-xl font-semibold">Nuova prenotazione</h2>
      <ReservationForm initial={{
        room_id: s.room,
        check_in: s.check_in ?? s.date,
        check_out: s.check_out,
        adults: s.adults,
        children: s.children,
        total_amount: s.total,
        tourist_tax: s.tax,
        language: s.language,
        guest_first_name: first,
        guest_last_name: last,
        guest_email: s.guest_email,
        guest_phone: s.guest_phone,
      }} />
    </div>
  );
}