import { supabase } from "@/integrations/supabase/client";
import { Hospital, haversineKm } from "@/lib/hospitals";

export const ENGINE_VERSION = "mediroute-router-v1";

export interface CandidateDoctor {
  user_id: string;
  full_name: string | null;
  specialization: string | null;
  hospital_id: string | null;
  available: boolean;
}

export interface ScoreBreakdown {
  specialization: number; // 0-40
  distance: number;       // 0-30
  workload: number;       // 0-20
  efficiency: number;     // 0-10
}

export interface RankedDoctor {
  doctor: CandidateDoctor;
  hospital?: Hospital;
  total: number;
  breakdown: ScoreBreakdown;
  distance_km?: number;
  active_patients: number;
  reason: string;
}

const SPEC_KEYWORDS: Record<string, string[]> = {
  skin: ["derm", "skin"],
  face: ["derm", "skin", "plastic"],
  eye: ["ophthal", "eye"],
  mouth: ["dent", "oral", "ent"],
  wound: ["surg", "general"],
  nail: ["derm", "skin"],
};

const matchSpecialization = (spec: string | null, scanType?: string) => {
  if (!spec || !scanType) return 0;
  const s = spec.toLowerCase();
  const keys = SPEC_KEYWORDS[scanType] ?? [];
  if (keys.some((k) => s.includes(k))) return 40;
  // partial credit for "general" doctors
  if (s.includes("general") || s.includes("family")) return 20;
  return 10;
};

const distanceScore = (km?: number) => {
  if (km == null) return 15; // unknown → mid
  if (km <= 2) return 30;
  if (km <= 5) return 25;
  if (km <= 15) return 18;
  if (km <= 40) return 10;
  return 4;
};

const workloadScore = (active: number) => {
  if (active === 0) return 20;
  if (active <= 2) return 16;
  if (active <= 5) return 12;
  if (active <= 10) return 6;
  return 2;
};

const efficiencyScore = (completedRatio: number) => {
  // completedRatio 0..1
  return Math.round(completedRatio * 10);
};

export interface RouteInput {
  scanType?: string;
  risk?: "low" | "medium" | "high";
  patientLocation?: { lat: number; lng: number } | null;
  hospitals: Hospital[];
  preferredHospitalId?: string | null;
}

export interface RouteResult {
  requestId: string;
  ranked: RankedDoctor[];
  selected: RankedDoctor | null;
  reasoning: string;
  engineVersion: string;
  timestamp: string;
}

export const routeBestDoctor = async (input: RouteInput): Promise<RouteResult> => {
  const requestId = `REQ-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const timestamp = new Date().toISOString();

  // Pull global doctor pool (only available)
  const { data: doctorRows } = await supabase
    .from("doctor_profiles")
    .select("user_id, full_name, specialization, hospital_id, available")
    .eq("available", true);

  const doctors = (doctorRows ?? []) as CandidateDoctor[];

  // Pull workload counts in one go
  const { data: apptRows } = await supabase
    .from("appointments")
    .select("doctor_id, status");
  const activeByDoctor = new Map<string, number>();
  const completedByDoctor = new Map<string, { c: number; t: number }>();
  (apptRows ?? []).forEach((a: any) => {
    if (!a.doctor_id) return;
    if (["pending", "accepted"].includes(a.status)) {
      activeByDoctor.set(a.doctor_id, (activeByDoctor.get(a.doctor_id) ?? 0) + 1);
    }
    const cur = completedByDoctor.get(a.doctor_id) ?? { c: 0, t: 0 };
    cur.t += 1;
    if (a.status === "completed") cur.c += 1;
    completedByDoctor.set(a.doctor_id, cur);
  });

  const hospitalsById = new Map(input.hospitals.map((h) => [h.id, h]));

  const ranked: RankedDoctor[] = doctors.map((doc) => {
    const hospital = doc.hospital_id ? hospitalsById.get(doc.hospital_id) : undefined;
    const dKm =
      input.patientLocation && hospital?.latitude != null && hospital?.longitude != null
        ? haversineKm(input.patientLocation, { lat: hospital.latitude, lng: hospital.longitude })
        : undefined;

    const active = activeByDoctor.get(doc.user_id) ?? 0;
    const eff = completedByDoctor.get(doc.user_id);
    const ratio = eff && eff.t > 0 ? eff.c / eff.t : 0.5;

    let bSpec = matchSpecialization(doc.specialization, input.scanType);
    let bDist = distanceScore(dKm);
    const bLoad = workloadScore(active);
    const bEff = efficiencyScore(ratio);

    // Preferred hospital boost
    if (input.preferredHospitalId && doc.hospital_id === input.preferredHospitalId) {
      bDist = Math.max(bDist, 28);
    }

    const breakdown: ScoreBreakdown = {
      specialization: bSpec,
      distance: bDist,
      workload: bLoad,
      efficiency: bEff,
    };
    const total = bSpec + bDist + bLoad + bEff;

    const parts: string[] = [];
    if (bSpec >= 40) parts.push("specialty match");
    else if (bSpec >= 20) parts.push("general specialty");
    if (dKm != null) parts.push(`${dKm.toFixed(1)} km away`);
    parts.push(`${active} active patient${active === 1 ? "" : "s"}`);
    if (eff && eff.t > 0) parts.push(`${Math.round(ratio * 100)}% completion rate`);

    return {
      doctor: doc,
      hospital,
      total,
      breakdown,
      distance_km: dKm,
      active_patients: active,
      reason: parts.join(" · "),
    };
  });

  // For high risk, prefer referral hospitals slightly
  if (input.risk === "high") {
    ranked.forEach((r) => {
      if (r.hospital?.type === "referral") r.total += 3;
    });
  }

  ranked.sort((a, b) => b.total - a.total);
  const selected = ranked[0] ?? null;

  const reasoning = selected
    ? `Selected Dr. ${selected.doctor.full_name ?? "—"} based on ${selected.reason}. Total score ${selected.total.toFixed(1)}/100.`
    : "No available doctor in the global pool — appointment will be queued for triage.";

  return { requestId, ranked, selected, reasoning, engineVersion: ENGINE_VERSION, timestamp };
};
