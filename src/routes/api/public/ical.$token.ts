import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/public/ical/$token")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: room, error } = await supabaseAdmin
          .from("rooms")
          .select("id, name, ical_export_token")
          .eq("ical_export_token", params.token)
          .maybeSingle();
        if (error || !room) return new Response("Not found", { status: 404 });

        const { data: reservations } = await supabaseAdmin
          .from("reservations")
          .select("id, code, check_in, check_out, status, adults, children, primary_guest:guests!reservations_primary_guest_id_fkey(first_name, last_name)")
          .eq("room_id", room.id)
          .neq("status", "cancelled");

        const fmt = (d: string) => d.replace(/-/g, "");
        const stamp = new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
        const lines: string[] = [
          "BEGIN:VCALENDAR",
          "VERSION:2.0",
          "PRODID:-//DEA Central Room//Gestionale//IT",
          "CALSCALE:GREGORIAN",
          `X-WR-CALNAME:${room.name}`,
        ];
        for (const r of reservations ?? []) {
          const g = Array.isArray(r.primary_guest) ? r.primary_guest[0] : r.primary_guest;
          const guestName = g ? `${g.first_name} ${g.last_name}` : "Ospite";
          lines.push(
            "BEGIN:VEVENT",
            `UID:${r.id}@dea-central-room`,
            `DTSTAMP:${stamp}`,
            `DTSTART;VALUE=DATE:${fmt(r.check_in)}`,
            `DTEND;VALUE=DATE:${fmt(r.check_out)}`,
            `SUMMARY:${guestName} (${r.code})`,
            `DESCRIPTION:${r.adults} adulti, ${r.children} bambini - Stato: ${r.status}`,
            "END:VEVENT",
          );
        }
        lines.push("END:VCALENDAR");

        return new Response(lines.join("\r\n"), {
          headers: {
            "Content-Type": "text/calendar; charset=utf-8",
            "Cache-Control": "public, max-age=300",
          },
        });
      },
    },
  },
});