import { supabase } from "@/integrations/supabase/client";

export interface Hospital {
  id: string;
  name: string;
  type: string;
  district: string | null;
  latitude: number | null;
  longitude: number | null;
  phone: string | null;
  specialties: string[] | null;
  distance_km?: number;
  travel_min?: number;
}

export const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
};

export const fetchHospitals = async (): Promise<Hospital[]> => {
  const { data, error } = await supabase.from("hospitals").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as Hospital[];
};

export const recommendHospitals = (
  hospitals: Hospital[],
  user: { lat: number; lng: number } | null,
  risk: "low" | "medium" | "high",
  limit = 3
): Hospital[] => {
  const enriched = hospitals.map((h) => {
    const dist =
      user && h.latitude != null && h.longitude != null
        ? haversineKm(user, { lat: h.latitude, lng: h.longitude })
        : undefined;
    return {
      ...h,
      distance_km: dist,
      travel_min: dist != null ? Math.max(5, Math.round((dist / 40) * 60)) : undefined,
    };
  });
  // High risk → prefer referral hospitals
  const ranked = enriched.sort((a, b) => {
    if (risk === "high") {
      const sa = a.type === "referral" ? 0 : a.type === "district" ? 1 : 2;
      const sb = b.type === "referral" ? 0 : b.type === "district" ? 1 : 2;
      if (sa !== sb) return sa - sb;
    }
    return (a.distance_km ?? 9e9) - (b.distance_km ?? 9e9);
  });
  return ranked.slice(0, limit);
};

export const getUserLocation = (): Promise<{ lat: number; lng: number } | null> =>
  new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve(null);
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => resolve(null),
      { timeout: 5000 }
    );
  });
