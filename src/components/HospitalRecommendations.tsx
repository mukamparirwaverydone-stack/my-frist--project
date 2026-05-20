import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { MapPin, Phone, Navigation2, Building2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { fetchHospitals, getUserLocation, recommendHospitals, Hospital } from "@/lib/hospitals";
import { Risk } from "@/lib/scan-types";

export const HospitalRecommendations = ({ risk, scanId }: { risk: Risk; scanId?: string | null }) => {
  const [list, setList] = useState<Hospital[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [hospitals, loc] = await Promise.all([fetchHospitals(), getUserLocation()]);
        setList(recommendHospitals(hospitals, loc, risk, 3));
      } finally {
        setLoading(false);
      }
    })();
  }, [risk]);

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-card">
      <div className="flex items-center gap-2 mb-4">
        <div className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
          <Building2 className="h-4 w-4" />
        </div>
        <div>
          <h3 className="font-display text-lg font-bold">Recommended hospitals</h3>
          <p className="text-xs text-muted-foreground">
            {risk === "high" ? "Urgent — referral hospitals prioritized" : "Sorted by distance"}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="grid place-items-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-primary" />
        </div>
      ) : (
        <ul className="space-y-3">
          {list.map((h) => (
            <li key={h.id} className="flex items-start justify-between gap-3 rounded-xl border border-border bg-background p-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-semibold truncate">{h.name}</span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-primary/10 text-primary">
                    {h.type}
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                  {h.district && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{h.district}</span>}
                  {h.distance_km != null && (
                    <span className="inline-flex items-center gap-1">
                      <Navigation2 className="h-3 w-3" />{h.distance_km.toFixed(1)} km · ~{h.travel_min} min
                    </span>
                  )}
                  {h.phone && <span className="inline-flex items-center gap-1"><Phone className="h-3 w-3" />{h.phone}</span>}
                </div>
              </div>
              <Button size="sm" variant="hero" asChild>
                <Link to={`/book?hospital=${h.id}${scanId ? `&scan=${scanId}` : ""}`}>Book</Link>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
