import { createFileRoute } from "@tanstack/react-router";
import { ReservationForm } from "@/components/ReservationForm";
import { z } from "zod";

const search = z.object({ room: z.string().optional(), date: z.string().optional() });

export const Route = createFileRoute("/_authenticated/reservations/new")({
  validateSearch: search,
  component: NewReservation,
});

function NewReservation() {
  const { room, date } = Route.useSearch();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <h2 className="text-xl font-semibold">Nuova prenotazione</h2>
      <ReservationForm initial={{ room_id: room, check_in: date }} />
    </div>
  );
}