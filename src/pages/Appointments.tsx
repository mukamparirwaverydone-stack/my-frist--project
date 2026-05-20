import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarCheck2, Clock, MapPin, FileDown, Sparkles, Paperclip, AlertTriangle, CheckCircle2, Circle } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { generateScanReport } from "@/lib/pdf-report";
import type { ScanResult } from "@/lib/scan-types";
import { toast } from "sonner";

interface Appt {
  id: string;
  scheduled_at: string;
  reason: string | null;
  status: string;
  urgency: string;
  attachments: any;
  doctor_id: string | null;
  hospital_id: string | null;
  scan_id: string | null;
  hospitals?: { name: string; district: string | null } | null;
}

const STEPS = ["pending", "assigned", "accepted", "scheduled", "completed"] as const;
const STEP_LABEL: Record<string, string> = {
  pending: "Pending",
  assigned: "Doctor assigned",
  accepted: "Doctor accepted",
  scheduled: "Scheduled",
  completed: "Completed",
};

const stepIndex = (a: Appt) => {
  if (a.status === "completed") return 4;
  if (a.status === "rejected") return -1;
  if (a.status === "scheduled") return 3;
  if (a.status === "accepted") return 2;
  if (a.doctor_id) return 1; // pending but assigned
  return 0;
};

const urgencyStyle = (u: string) => {
  if (u === "emergency") return "bg-risk-high/15 text-risk-high border-risk-high/30";
  if (u === "high") return "bg-risk-high/10 text-risk-high border-risk-high/20";
  if (u === "low") return "bg-risk-low/15 text-risk-low border-risk-low/30";
  return "bg-muted text-muted-foreground border-border";
};

const Appointments = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Appt[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("appointments")
        .select("*, hospitals(name, district)")
        .eq("patient_id", user.id)
        .order("scheduled_at", { ascending: false });
      setItems((data ?? []) as any);
      setLoading(false);
    })();
  }, [user]);

  const downloadReport = async (appt: Appt) => {
    if (!user) return;
    toast.loading("Building report…", { id: "pdf" });

    // Fetch scan + decision log + doctor name
    const [{ data: log }, scanRes] = await Promise.all([
      supabase
        .from("system_decision_logs")
        .select("*")
        .eq("appointment_id", appt.id)
        .maybeSingle(),
      appt.scan_id
        ? supabase.from("scans").select("*").eq("id", appt.scan_id).maybeSingle()
        : Promise.resolve({ data: null } as any),
    ]);

    let doctorName: string | null = null;
    if (log?.selected_doctor_id) {
      const { data: doc } = await supabase
        .from("doctor_profiles")
        .select("full_name")
        .eq("user_id", log.selected_doctor_id)
        .maybeSingle();
      doctorName = doc?.full_name ?? null;
    }

    const scan = scanRes?.data;
    const result: ScanResult = (scan?.ai_result as any) ?? {
      imageQuality: { usable: true, notes: "" },
      findings: [],
      possibleConditions: [],
      risk: (scan?.risk as any) ?? "low",
      nextSteps: [],
      preventionTips: [],
      urgentSigns: [],
      doctorGuidance: { differential: [], investigations: [], medicationClasses: [], referral: "" },
    };

    generateScanReport({
      patientEmail: user.email,
      scanType: scan?.scan_type ?? "general",
      symptoms: scan?.symptoms ?? appt.reason ?? undefined,
      result,
      hospital: appt.hospitals?.name,
      decisionLog: log
        ? {
            requestId: log.request_id,
            engineVersion: log.engine_version,
            timestamp: log.created_at,
            doctorName,
            hospitalName: appt.hospitals?.name ?? null,
            totalScore: Number(log.total_score),
            breakdown: log.score_breakdown as any,
            reasoning: log.reasoning ?? "",
            topCandidates: ((log.ranked_candidates as any[]) ?? []).map((c: any) => ({
              name: `Dr. ${c.name ?? "—"}${c.specialization ? ` (${c.specialization})` : ""}`,
              score: Number(c.score),
              reason: c.reason ?? "",
            })),
          }
        : undefined,
    });
    toast.success("Report downloaded", { id: "pdf" });
  };

  const statusStyle = (s: string) =>
    s === "accepted" ? "bg-risk-low/15 text-risk-low" :
    s === "rejected" ? "bg-risk-high/15 text-risk-high" :
    s === "completed" ? "bg-primary/10 text-primary" :
    "bg-risk-medium/15 text-risk-medium";

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-10 max-w-3xl">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold">My Appointments</h1>
            <p className="mt-1 text-muted-foreground">Track your bookings and download reports with the AI decision log.</p>
          </div>
          <Button variant="hero" asChild><Link to="/book">New booking</Link></Button>
        </div>

        <div className="mt-8 space-y-3">
          {loading ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border p-10 text-center">
              <CalendarCheck2 className="h-8 w-8 mx-auto text-muted-foreground" />
              <p className="mt-3 text-sm text-muted-foreground">No appointments yet.</p>
              <Button variant="hero" className="mt-4" asChild><Link to="/book">Book your first</Link></Button>
            </div>
          ) : (
            items.map((a) => {
              const idx = stepIndex(a);
              const attCount = Array.isArray(a.attachments) ? a.attachments.length : 0;
              return (
              <div key={a.id} className="rounded-2xl border border-border bg-card p-4 shadow-card">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-1.5 flex-wrap mb-1">
                      <p className="font-semibold">{a.hospitals?.name || "Hospital"}</p>
                      <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${urgencyStyle(a.urgency)}`}>
                        {a.urgency === "emergency" && <AlertTriangle className="h-2.5 w-2.5 inline -mt-0.5 mr-0.5" />}
                        {a.urgency}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-3 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(a.scheduled_at).toLocaleString()}</span>
                      {a.hospitals?.district && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{a.hospitals.district}</span>}
                      {attCount > 0 && <span className="inline-flex items-center gap-1"><Paperclip className="h-3 w-3" />{attCount} file(s)</span>}
                    </div>
                    {a.reason && <p className="mt-2 text-sm text-muted-foreground">{a.reason}</p>}
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${statusStyle(a.status)}`}>{a.status}</span>
                    <Button size="sm" variant="outline" onClick={() => downloadReport(a)}>
                      <FileDown className="h-3.5 w-3.5" /> Report
                    </Button>
                  </div>
                </div>

                {/* Status timeline */}
                {a.status !== "rejected" && (
                  <div className="mt-4 flex items-center gap-1.5 overflow-x-auto">
                    {STEPS.map((s, i) => {
                      const reached = i <= idx;
                      const current = i === idx;
                      return (
                        <div key={s} className="flex items-center gap-1.5 flex-shrink-0">
                          {reached ? (
                            <CheckCircle2 className={`h-4 w-4 ${current ? "text-primary animate-pulse" : "text-risk-low"}`} />
                          ) : (
                            <Circle className="h-4 w-4 text-muted-foreground/40" />
                          )}
                          <span className={`text-[10px] uppercase tracking-wider ${reached ? (current ? "text-primary font-bold" : "text-foreground") : "text-muted-foreground/60"}`}>
                            {STEP_LABEL[s]}
                          </span>
                          {i < STEPS.length - 1 && <span className={`w-4 h-px ${reached ? "bg-risk-low" : "bg-border"}`} />}
                        </div>
                      );
                    })}
                  </div>
                )}

                <p className="mt-2 text-[10px] text-muted-foreground inline-flex items-center gap-1">
                  <Sparkles className="h-3 w-3 text-primary" /> AI-routed via MediRoute global doctor pool
                </p>
              </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
};

export default Appointments;
