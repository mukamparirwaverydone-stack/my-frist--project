import { useEffect, useState } from "react";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { Loader2, CalendarClock, Building2, Sparkles, MapPin, LocateFixed, Trophy, Paperclip, X, AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { fetchHospitals, Hospital, getUserLocation } from "@/lib/hospitals";
import { routeBestDoctor, RankedDoctor, RouteResult, ENGINE_VERSION } from "@/lib/doctor-router";
import { toast } from "sonner";

interface UploadedFile { path: string; name: string; size: number; type: string; }

const Book = () => {
  const { user } = useAuth();
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [hospitals, setHospitals] = useState<Hospital[]>([]);
  const [hospitalId, setHospitalId] = useState<string>(params.get("hospital") || "");
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [urgency, setUrgency] = useState<"low" | "normal" | "high" | "emergency">("normal");
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [routing, setRouting] = useState(false);
  const [route, setRoute] = useState<RouteResult | null>(null);
  const [location, setLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [manualHospitalAsLoc, setManualHospitalAsLoc] = useState<string>("");
  const scanId = params.get("scan");
  const scanType = params.get("type") || "skin";
  const risk = (params.get("risk") as "low" | "medium" | "high") || "medium";

  useEffect(() => {
    if (!user) { nav("/login"); return; }
    (async () => {
      const h = await fetchHospitals();
      setHospitals(h);
    })();
  }, [user, nav]);

  // Try GPS automatically once
  useEffect(() => {
    (async () => {
      setLocating(true);
      const loc = await getUserLocation();
      setLocation(loc);
      setLocating(false);
    })();
  }, []);

  const useManualLocation = (hid: string) => {
    setManualHospitalAsLoc(hid);
    const h = hospitals.find((x) => x.id === hid);
    if (h?.latitude != null && h?.longitude != null) {
      setLocation({ lat: h.latitude, lng: h.longitude });
      toast.success("Using selected area as your location");
    }
  };

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!user || !e.target.files?.length) return;
    setUploading(true);
    const newOnes: UploadedFile[] = [];
    for (const file of Array.from(e.target.files)) {
      if (file.size > 8 * 1024 * 1024) { toast.error(`${file.name} is larger than 8MB`); continue; }
      const path = `${user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
      const { error } = await supabase.storage.from("appointment-files").upload(path, file);
      if (error) { toast.error(`${file.name}: ${error.message}`); continue; }
      newOnes.push({ path, name: file.name, size: file.size, type: file.type });
    }
    setFiles((f) => [...f, ...newOnes]);
    setUploading(false);
    e.target.value = "";
  };

  const removeFile = async (path: string) => {
    await supabase.storage.from("appointment-files").remove([path]);
    setFiles((f) => f.filter((x) => x.path !== path));
  };

  const runRouter = async () => {
    setRouting(true);
    const r = await routeBestDoctor({
      scanType,
      risk,
      patientLocation: location,
      hospitals,
      preferredHospitalId: hospitalId || null,
    });
    setRoute(r);
    setRouting(false);
    if (!r.selected) toast.warning("No doctor available right now — booking will queue.");
    else toast.success(`AI selected Dr. ${r.selected.doctor.full_name ?? "—"}`);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!date) {
      toast.error("Pick a preferred date — your doctor will assign the time");
      return;
    }
    setSubmitting(true);

    // Ensure router has run
    let r = route;
    if (!r) {
      r = await routeBestDoctor({
        scanType, risk, patientLocation: location, hospitals,
        preferredHospitalId: hospitalId || null,
      });
      setRoute(r);
    }

    // Placeholder scheduled_at (12:00 of requested date) — final slot is set when the doctor approves.
    const scheduled = new Date(`${date}T12:00`);
    let assignedDoctor = r.selected?.doctor.user_id ?? null;
    let finalHospitalId = hospitalId || r.selected?.hospital?.id || null;

    // Fallback: if AI router found no candidate, assign ANY available doctor
    if (!assignedDoctor) {
      const { data: anyDoc } = await supabase
        .from("doctor_profiles")
        .select("user_id, hospital_id")
        .eq("available", true)
        .limit(1)
        .maybeSingle();
      if (anyDoc) {
        assignedDoctor = anyDoc.user_id;
        finalHospitalId = finalHospitalId || anyDoc.hospital_id || null;
        toast.info("Assigned an available doctor (fallback)");
      }
    }

    const { data: appt, error } = await supabase
      .from("appointments")
      .insert({
        patient_id: user.id,
        doctor_id: assignedDoctor,
        hospital_id: finalHospitalId,
        scan_id: scanId,
        scheduled_at: scheduled.toISOString(),
        reason,
        status: "pending",
        urgency,
        attachments: files as any,
        assigned_at: assignedDoctor ? new Date().toISOString() : null,
      })
      .select()
      .single();
    if (error) {
      toast.error(error.message);
      setSubmitting(false);
      return;
    }

    // Persist decision log (transparency / audit)
    if (r.selected) {
      await supabase.from("system_decision_logs").insert({
        request_id: r.requestId,
        appointment_id: appt.id,
        patient_id: user.id,
        selected_doctor_id: r.selected.doctor.user_id,
        hospital_id: r.selected.hospital?.id ?? null,
        engine_version: r.engineVersion,
        total_score: r.selected.total,
        score_breakdown: r.selected.breakdown as any,
        ranked_candidates: r.ranked.slice(0, 5).map((c) => ({
          doctor_id: c.doctor.user_id,
          name: c.doctor.full_name,
          specialization: c.doctor.specialization,
          score: c.total,
          breakdown: c.breakdown,
          distance_km: c.distance_km,
          active_patients: c.active_patients,
          reason: c.reason,
        })) as any,
        reasoning: r.reasoning,
        patient_lat: location?.lat ?? null,
        patient_lng: location?.lng ?? null,
      });
    }

    // Notify patient
    await supabase.from("notifications").insert({
      user_id: user.id,
      title: "Appointment booked",
      body: r.selected
        ? `AI assigned Dr. ${r.selected.doctor.full_name ?? "your doctor"} for ${scheduled.toLocaleString()}.`
        : `Your appointment is queued for ${scheduled.toLocaleString()}.`,
      link: "/appointments",
    });
    if (assignedDoctor) {
      await supabase.from("notifications").insert({
        user_id: assignedDoctor,
        title: "New AI-routed appointment",
        body: `Patient booked you for ${scheduled.toLocaleString()}. (Score ${r.selected!.total.toFixed(1)})`,
        link: "/doctor",
      });
    }
    toast.success("Appointment booked");
    nav("/appointments");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-10 max-w-3xl">
        <h1 className="font-display text-3xl font-bold">Book Appointment</h1>
        <p className="mt-2 text-muted-foreground">
          Our AI router scans the global doctor pool and picks the best match by specialty, distance, and workload.
        </p>

        {/* Location */}
        <div className="mt-6 rounded-2xl border border-border bg-card p-4 shadow-card flex items-start gap-3 flex-wrap">
          <MapPin className="h-4 w-4 text-primary mt-1" />
          <div className="flex-1 min-w-[200px]">
            <p className="text-sm font-semibold">Your location</p>
            {location ? (
              <p className="text-xs text-muted-foreground mt-0.5">
                Detected: {location.lat.toFixed(3)}, {location.lng.toFixed(3)}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground mt-0.5">Not detected — pick an area below</p>
            )}
          </div>
          <Button variant="outline" size="sm" onClick={async () => {
            setLocating(true);
            const loc = await getUserLocation();
            setLocation(loc);
            setLocating(false);
            if (!loc) toast.error("GPS unavailable — pick a location manually");
          }}>
            {locating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LocateFixed className="h-3.5 w-3.5" />} Detect
          </Button>
          <Select value={manualHospitalAsLoc} onValueChange={useManualLocation}>
            <SelectTrigger className="w-[200px]"><SelectValue placeholder="Pick area manually" /></SelectTrigger>
            <SelectContent>
              {hospitals.filter((h) => h.latitude != null).map((h) => (
                <SelectItem key={h.id} value={h.id}>{h.district || h.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-5 rounded-2xl border border-border bg-card p-6 shadow-card">
          <div>
            <Label className="flex items-center gap-1.5"><Building2 className="h-3.5 w-3.5" /> Preferred hospital (optional)</Label>
            <Select value={hospitalId} onValueChange={setHospitalId}>
              <SelectTrigger className="mt-1.5"><SelectValue placeholder="Let AI choose, or pick one" /></SelectTrigger>
              <SelectContent>
                {hospitals.map((h) => (
                  <SelectItem key={h.id} value={h.id}>{h.name} — {h.type}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="flex items-center gap-1.5"><CalendarClock className="h-3.5 w-3.5" /> Preferred date</Label>
            <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} required className="mt-1.5" />
            <p className="mt-1 text-[11px] text-muted-foreground">
              You don't pick a time — the doctor will assign one of 10 daily slots (09:00–18:00) when approving your request.
            </p>
          </div>

          <div>
            <Label>Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Briefly describe what you'd like to discuss" className="mt-1.5" />
          </div>

          <div>
            <Label className="flex items-center gap-1.5"><AlertTriangle className="h-3.5 w-3.5" /> Urgency level</Label>
            <Select value={urgency} onValueChange={(v) => setUrgency(v as any)}>
              <SelectTrigger className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low — routine check</SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
                <SelectItem value="high">High — needs attention soon</SelectItem>
                <SelectItem value="emergency">Emergency — urgent care needed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div>
            <Label className="flex items-center gap-1.5"><Paperclip className="h-3.5 w-3.5" /> Attachments (optional)</Label>
            <Input type="file" multiple accept="image/*,application/pdf" onChange={onUpload} disabled={uploading} className="mt-1.5" />
            <p className="mt-1 text-[11px] text-muted-foreground">Up to 8MB per file — PDFs or images. Visible to your assigned doctor.</p>
            {files.length > 0 && (
              <ul className="mt-2 space-y-1.5">
                {files.map((f) => (
                  <li key={f.path} className="flex items-center justify-between gap-2 text-xs rounded border border-border bg-background px-2.5 py-1.5">
                    <span className="truncate flex items-center gap-1.5"><Paperclip className="h-3 w-3" />{f.name} <span className="text-muted-foreground">({Math.round(f.size / 1024)} KB)</span></span>
                    <button type="button" onClick={() => removeFile(f.path)} className="text-muted-foreground hover:text-destructive"><X className="h-3.5 w-3.5" /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Button type="button" variant="outline" className="w-full" onClick={runRouter} disabled={routing}>
            {routing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {routing ? "Detecting nearest hospital and best doctor…" : "Run AI doctor router"}
          </Button>

          {/* Ranked list */}
          {route && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
              <p className="text-xs font-bold uppercase tracking-widest text-primary flex items-center gap-1.5">
                <Trophy className="h-3.5 w-3.5" /> AI Routing — Request {route.requestId}
              </p>
              <p className="mt-1.5 text-sm">{route.reasoning}</p>
              <ul className="mt-3 space-y-2">
                {route.ranked.slice(0, 5).map((c, i) => (
                  <li key={c.doctor.user_id} className={`rounded-lg border p-2.5 text-xs ${i === 0 ? "border-primary bg-card" : "border-border bg-background"}`}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">
                        #{i + 1} Dr. {c.doctor.full_name ?? "—"}
                        {c.doctor.specialization ? <span className="text-muted-foreground font-normal"> · {c.doctor.specialization}</span> : null}
                      </span>
                      <span className="text-primary font-bold">{c.total.toFixed(1)}/100</span>
                    </div>
                    <div className="mt-1 text-muted-foreground">{c.reason}</div>
                    <div className="mt-1 text-[10px] text-muted-foreground">
                      Spec {c.breakdown.specialization}/40 · Dist {c.breakdown.distance}/30 · Load {c.breakdown.workload}/20 · Eff {c.breakdown.efficiency}/10
                    </div>
                  </li>
                ))}
                {route.ranked.length === 0 && (
                  <li className="text-xs text-muted-foreground">No doctors registered in the pool yet.</li>
                )}
              </ul>
              <p className="mt-2 text-[10px] text-muted-foreground">Engine {ENGINE_VERSION} · {new Date(route.timestamp).toLocaleString()}</p>
            </div>
          )}

          <Button type="submit" variant="hero" size="lg" className="w-full" disabled={submitting}>
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            Confirm booking
          </Button>
          <p className="text-xs text-muted-foreground text-center">
            View all bookings on the <Link to="/appointments" className="text-primary hover:underline">Appointments</Link> page.
          </p>
        </form>
      </main>
    </div>
  );
};

export default Book;
