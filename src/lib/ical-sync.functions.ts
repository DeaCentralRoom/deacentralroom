import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { parseICS } from "./ical-parser";

/**
 * Sincronizza un feed iCal esterno (Booking.com, Airbnb, Vrbo...).
 * - Scarica l'ICS
 * - Parsea gli eventi
 * - Upserta in ical_blocks (per feed_id + external_uid)
 * - Elimina i blocchi non più presenti (cancellazioni)
 * - Rileva conflitti con prenotazioni dirette
 * - Logga il risultato
 */
export const syncIcalFeed = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: { feedId: string }) => input)
  .handler(async ({ data, context }) => {
    const { supabase } = context;
    const { feedId } = data;

    const { data: feed, error: feedErr } = await supabase
      .from("ical_feeds").select("*").eq("id", feedId).maybeSingle();
    if (feedErr || !feed) throw new Error("Feed non trovato");

    let icsText = "";
    try {
      const res = await fetch(feed.url, {
        headers: { "User-Agent": "DEA-Central-Room/1.0", Accept: "text/calendar,*/*" },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      icsText = await res.text();
      if (!icsText.includes("BEGIN:VCALENDAR")) throw new Error("Risposta non è un file iCal valido");
    } catch (e: any) {
      const msg = e?.message ?? "Errore di rete";
      await supabase.from("ical_feeds").update({
        last_sync_at: new Date().toISOString(),
        last_status: "error",
        last_error: msg,
      }).eq("id", feedId);
      await supabase.from("ical_sync_log").insert({
        feed_id: feedId, status: "error", message: msg,
      });
      throw new Error(msg);
    }

    const events = parseICS(icsText);

    // Ignora gli eventi che provengono dal NOSTRO calendario (UID @dea-central-room)
    // per evitare loop quando importiamo l'export di un OTA che a sua volta legge il nostro.
    const externalEvents = events.filter(e => !e.uid.endsWith("@dea-central-room"));

    // Esistenti per questo feed
    const { data: existing } = await supabase
      .from("ical_blocks").select("id, external_uid").eq("feed_id", feedId);
    const existingMap = new Map((existing ?? []).map(b => [b.external_uid, b.id]));

    let added = 0, updated = 0;
    const seenUids = new Set<string>();

    for (const ev of externalEvents) {
      seenUids.add(ev.uid);
      const payload = {
        feed_id: feedId,
        room_id: feed.room_id,
        external_uid: ev.uid,
        summary: ev.summary?.slice(0, 200) ?? null,
        description: ev.description?.slice(0, 1000) ?? null,
        check_in: ev.start,
        check_out: ev.end,
        raw: ev.raw.slice(0, 4000),
        last_seen_at: new Date().toISOString(),
      };
      if (existingMap.has(ev.uid)) {
        await supabase.from("ical_blocks").update(payload).eq("id", existingMap.get(ev.uid)!);
        updated++;
      } else {
        await supabase.from("ical_blocks").insert(payload);
        added++;
      }
    }

    // Rimuovi i blocchi non più presenti (cancellazioni / modifiche)
    const toRemove = (existing ?? []).filter(b => !seenUids.has(b.external_uid)).map(b => b.id);
    let removed = 0;
    if (toRemove.length > 0) {
      await supabase.from("ical_blocks").delete().in("id", toRemove);
      removed = toRemove.length;
    }

    // Rilevamento conflitti: prenotazioni dirette che si sovrappongono ai blocchi esterni
    const { data: blocks } = await supabase
      .from("ical_blocks").select("check_in, check_out").eq("feed_id", feedId);
    const { data: directRes } = await supabase
      .from("reservations").select("id, check_in, check_out, channel")
      .eq("room_id", feed.room_id)
      .neq("status", "cancelled");

    let conflicts = 0;
    for (const b of blocks ?? []) {
      for (const r of directRes ?? []) {
        // Ignora le prenotazioni che provengono dallo stesso canale (sono lo stesso evento)
        if (r.channel && feed.provider && r.channel.toLowerCase() === feed.provider.toLowerCase()) continue;
        const overlap = r.check_in < b.check_out && r.check_out > b.check_in;
        if (overlap) conflicts++;
      }
    }

    await supabase.from("ical_feeds").update({
      last_sync_at: new Date().toISOString(),
      last_status: conflicts > 0 ? "warning" : "ok",
      last_error: conflicts > 0 ? `${conflicts} conflitto/i rilevati` : null,
      events_count: externalEvents.length,
    }).eq("id", feedId);

    await supabase.from("ical_sync_log").insert({
      feed_id: feedId,
      status: conflicts > 0 ? "warning" : "ok",
      message: `Sincronizzato: ${externalEvents.length} eventi`,
      events_added: added,
      events_updated: updated,
      events_removed: removed,
      conflicts_detected: conflicts,
    });

    return { added, updated, removed, conflicts, total: externalEvents.length };
  });

export const syncAllFeeds = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase } = context;
    const { data: feeds } = await supabase
      .from("ical_feeds").select("id").eq("active", true);
    const results: any[] = [];
    for (const f of feeds ?? []) {
      try {
        const r = await syncIcalFeed({ data: { feedId: f.id } });
        results.push({ feedId: f.id, ok: true, ...r });
      } catch (e: any) {
        results.push({ feedId: f.id, ok: false, error: e?.message });
      }
    }
    return { synced: results.length, results };
  });