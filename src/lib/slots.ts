// 10 fixed daily slots per doctor (09:00 → 18:00 hourly).
// Patients never pick the time — system assigns the next free slot on approval.
import { supabase } from "@/integrations/supabase/client";

export const SLOT_HOURS = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
export const SLOTS_PER_DAY = SLOT_HOURS.length;

const startOfDayISO = (d: Date) => {
  const x = new Date(d); x.setHours(0, 0, 0, 0); return x.toISOString();
};
const endOfDayISO = (d: Date) => {
  const x = new Date(d); x.setHours(23, 59, 59, 999); return x.toISOString();
};

/** Find next free slot for a doctor on a specific date. Returns null if full. */
export async function findNextFreeSlot(doctorId: string, date: Date): Promise<Date | null> {
  const { data } = await supabase
    .from("appointments")
    .select("scheduled_at,status")
    .eq("doctor_id", doctorId)
    .gte("scheduled_at", startOfDayISO(date))
    .lte("scheduled_at", endOfDayISO(date))
    .in("status", ["pending", "accepted"]);

  const taken = new Set(
    (data ?? []).map((a: any) => new Date(a.scheduled_at).getHours())
  );
  for (const h of SLOT_HOURS) {
    if (!taken.has(h)) {
      const slot = new Date(date);
      slot.setHours(h, 0, 0, 0);
      return slot;
    }
  }
  return null;
}

export async function countAcceptedToday(doctorId: string, date: Date): Promise<number> {
  const { count } = await supabase
    .from("appointments")
    .select("id", { head: true, count: "exact" })
    .eq("doctor_id", doctorId)
    .gte("scheduled_at", startOfDayISO(date))
    .lte("scheduled_at", endOfDayISO(date))
    .eq("status", "accepted");
  return count ?? 0;
}
