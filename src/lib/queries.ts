import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const propertyQuery = queryOptions({
  queryKey: ["property"],
  queryFn: async () => {
    const { data, error } = await supabase.from("property").select("*").limit(1).maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const roomsQuery = queryOptions({
  queryKey: ["rooms"],
  queryFn: async () => {
    const { data, error } = await supabase.from("rooms").select("*").order("name");
    if (error) throw error;
    return data ?? [];
  },
});

export const guestsQuery = queryOptions({
  queryKey: ["guests"],
  queryFn: async () => {
    const { data, error } = await supabase.from("guests").select("*").order("last_name");
    if (error) throw error;
    return data ?? [];
  },
});

export const reservationsQuery = queryOptions({
  queryKey: ["reservations"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("reservations")
      .select("*, room:rooms(*), primary_guest:guests!reservations_primary_guest_id_fkey(*)")
      .order("check_in", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const taxConfigQuery = queryOptions({
  queryKey: ["tax_config"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("tourist_tax_config")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
});

export const housekeepingQuery = queryOptions({
  queryKey: ["housekeeping"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("housekeeping_tasks")
      .select("*, room:rooms(*), reservation:reservations(*)")
      .order("task_date", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const paymentsQuery = queryOptions({
  queryKey: ["payments"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("payments")
      .select("*, reservation:reservations(code, primary_guest:guests!reservations_primary_guest_id_fkey(first_name, last_name))")
      .order("paid_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const alloggiatiExportsQuery = queryOptions({
  queryKey: ["alloggiati_exports"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("alloggiati_exports")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const icalFeedsQuery = queryOptions({
  queryKey: ["ical_feeds"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ical_feeds")
      .select("*, room:rooms(name)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const icalBlocksQuery = queryOptions({
  queryKey: ["ical_blocks"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ical_blocks")
      .select("*, feed:ical_feeds(provider)")
      .order("check_in", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});

export const icalSyncLogQuery = queryOptions({
  queryKey: ["ical_sync_log"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("ical_sync_log")
      .select("*, feed:ical_feeds(provider, room:rooms(name))")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) throw error;
    return data ?? [];
  },
});

export const quotesQuery = queryOptions({
  queryKey: ["quotes"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("quotes")
      .select("*, room:rooms(name)")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
});

export const appSettingsQuery = queryOptions({
  queryKey: ["app_settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("app_settings").select("*");
    if (error) throw error;
    const map: Record<string, any> = {};
    for (const r of data ?? []) map[r.key] = r.value;
    return map;
  },
});

export const ratePlansQuery = queryOptions({
  queryKey: ["rate_plans"],
  queryFn: async () => {
    const { data, error } = await supabase.from("rate_plans").select("*").order("start_date", { ascending: true });
    if (error) throw error;
    return data ?? [];
  },
});