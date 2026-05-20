import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles, Loader2, FileText, CheckCircle2, XCircle, MapPin, Clock,
  Stethoscope, AlertTriangle, ScrollText, Paperclip, Activity,
} from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { DoctorSidebar } from "@/components/DoctorSidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Appt {
  id: string;
  scheduled_at: string;
  reason: string | null;
  status: string;
  urgency: string;
  attachments: any;
  patient_id: string;
  hospital_id: string | null;
  scan_id: string | null;
  hospitals?: { name: string; district: string | null } | null;
  patient_email?: string;
  scan?: { risk: string | null; symptoms: string | null; image_url: string | null; ai_result: any } | null;
}

interface DecisionLog {
  request_id: string;
  engine_version: string;
  total_score: number;
  score_breakdown: any;
  ranked_candidates: any;
  reasoning: string | null;
  patient_lat: number | null;
  patient_lng: number | null;
  created_at: string;
}

const urgencyStyle = (u: string) => {
  if (u === "emergency") return "bg-risk-high/15 text-risk-high border-risk-high/30";
  if (u === "high") return "bg-risk-high/10 text-risk-high border-risk-high/20";
  if (u === "low") return "bg-risk-low/15 text-risk-low border-risk-low/30";
  return "bg-muted text-muted-foreground border-border";
};

const statusStyle = (s: string) =>
  s === "accepted" ? "bg-risk-low/15 text-risk-low" :
  s === "rejected" ? "bg-risk-high/15 text-risk-high" :
  s === "completed" ? "bg-primary/10 text-primary" :
  "bg-risk-medium/15 text-risk-medium";

const DoctorCases = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Appt[]>([]);
  const [loading, setLoading] = useState(true);
  const [logFor, setLogFor] = useState<Appt | null>(null);
  const [log, setLog] = useState<DecisionLog | null>(null);
  const [logLoading, setLogLoading] = useState(false);
  const [acting, setActing] = useState<string | null>(null);

  const load = async () => {
    if (!user) return;
    setLoading(true);
    const { data } = await supabase
      .from("appointments")
      .select("*, hospitals(name, district)")
      .eq("doctor_id", user.id)
      .order("scheduled_at", { ascending: false });
    const list = (data ?? []) as any[];

    // hydrate scans
    const scanIds = list.map((a) => a.scan_id).filter(Boolean);
    if (scanIds.length) {
      const { data: scans } = await supabase
        .from("scans")
        .select("id, risk, symptoms, image_url, ai_result")
        .in("id", scanIds);
      const map = new Map((scans ?? []).map((s: any) => [s.id, s]));
      list.forEach((a) => (a.scan = a.scan_id ? map.get(a.scan_id) : null));
    }
    setItems(list);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user]);

  const openLog = async (a: Appt) => {
    setLogFor(a);
    setLog(null);
    setLogLoading(true);
    const { data } = await supabase
      .from("system_decision_logs")
      .select("*")
      .eq("appointment_id", a.id)
      .maybeSingle();
    setLog((data as any) ?? null);
    setLogLoading(false);
  };

  const transition = async (a: Appt, status: "accepted" | "rejected" | "scheduled" | "completed") => {
    setActing(a.id);
    const patch: any = { status };
    if (status === "accepted") patch.accepted_at = new Date().toISOString();
    if (status === "completed") patch.completed_at = new Date().toISOString();

    const { error } = await supabase.from("appointments").update(patch).eq("id", a.id);
    if (error) { toast.error(error.message); setActing(null); return; }

    // notify patient
    await supabase.from("notifications").insert({
      user_id: a.patient_id,
      title: `Appointment ${status}`,
      body: `Your doctor ${status} the appointment scheduled for ${new Date(a.scheduled_at).toLocaleString()}.`,
      link: "/appointments",
    });
    toast.success(`Marked ${status}`);
    setActing(null);
    load();
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <DoctorSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border bg-card/50 flex items-center px-4 gap-3">
            <SidebarTrigger />
            <div>
              <h1 className="font-semibold flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" /> AI Assigned Cases
              </h1>
              <p className="text-xs text-muted-foreground">
                Appointments routed to you by the MediRoute AI router
              </p>
            </div>
          </header>

          <main className="flex-1 overflow-y-auto p-6 lg:p-8">
            {loading ? (
              <div className="grid place-items-center py-20">
                <Loader2 className="h-6 w-6 animate-spin text-primary" />
              </div>
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border p-10 text-center max-w-xl mx-auto">
                <Stethoscope className="h-8 w-8 mx-auto text-muted-foreground" />
                <p className="mt-3 text-sm text-muted-foreground">No AI-routed appointments yet.</p>
              </div>
            ) : (
              <div className="grid gap-4 max-w-4xl mx-auto">
                {items.map((a) => {
                  const top = a.scan?.ai_result?.possibleConditions?.[0];
                  const risk = a.scan?.risk;
                  return (
                    <article key={a.id} className="rounded-2xl border border-border bg-card p-5 shadow-card">
                      <div className="flex items-start justify-between gap-3 flex-wrap">
                        <div className="flex-1 min-w-[200px]">
                          <div className="flex items-center gap-1.5 flex-wrap mb-1.5">
                            <Badge variant="outline" className="bg-primary/5 border-primary/30 text-primary">
                              <Sparkles className="h-3 w-3 mr-1" /> AI Assigned
                            </Badge>
                            <Badge variant="outline" className={urgencyStyle(a.urgency)}>
                              {a.urgency === "emergency" && <AlertTriangle className="h-3 w-3 mr-1" />}
                              Urgency: {a.urgency}
                            </Badge>
                            {risk === "high" && (
                              <Badge className="bg-risk-high/15 text-risk-high border-risk-high/30">
                                <AlertTriangle className="h-3 w-3 mr-1" /> High risk
                              </Badge>
                            )}
                            {risk === "medium" && <Badge className="bg-risk-medium/15 text-risk-medium border-risk-medium/30">Medium risk</Badge>}
                            {risk === "low" && <Badge className="bg-risk-low/15 text-risk-low border-risk-low/30">Low risk</Badge>}
                          </div>
                          <p className="font-semibold">
                            {top?.name ?? a.scan?.symptoms?.slice(0, 60) ?? a.reason ?? "New patient case"}
                          </p>
                          <div className="mt-1.5 flex flex-wrap gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />{new Date(a.scheduled_at).toLocaleString()}</span>
                            {a.hospitals?.name && <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{a.hospitals.name}</span>}
                            {Array.isArray(a.attachments) && a.attachments.length > 0 && (
                              <span className="inline-flex items-center gap-1"><Paperclip className="h-3 w-3" />{a.attachments.length} file(s)</span>
                            )}
                          </div>
                          {a.reason && <p className="mt-2 text-sm">{a.reason}</p>}
                          {a.scan?.symptoms && (
                            <p className="mt-1 text-sm text-muted-foreground line-clamp-2">{a.scan.symptoms}</p>
                          )}
                        </div>
                        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-1 rounded ${statusStyle(a.status)}`}>{a.status}</span>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => openLog(a)}>
                          <ScrollText className="h-3.5 w-3.5" /> Why was I assigned?
                        </Button>
                        {a.scan_id && (
                          <Button size="sm" variant="outline" asChild>
                            <Link to={`/doctor?case=${a.scan_id}`}>
                              <FileText className="h-3.5 w-3.5" /> Open scan
                            </Link>
                          </Button>
                        )}
                        {a.status === "pending" && (
                          <>
                            <Button size="sm" variant="hero" disabled={acting === a.id} onClick={() => transition(a, "accepted")}>
                              <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                            </Button>
                            <Button size="sm" variant="outline" disabled={acting === a.id} onClick={() => transition(a, "rejected")}>
                              <XCircle className="h-3.5 w-3.5" /> Decline
                            </Button>
                          </>
                        )}
                        {a.status === "accepted" && (
                          <Button size="sm" variant="hero" disabled={acting === a.id} onClick={() => transition(a, "completed")}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Mark completed
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Decision log modal */}
      <Dialog open={!!logFor} onOpenChange={(o) => !o && setLogFor(null)}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" /> System Decision Log
            </DialogTitle>
            <DialogDescription>
              Why the AI router selected you for this case
            </DialogDescription>
          </DialogHeader>
          {logLoading ? (
            <div className="grid place-items-center py-10"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
          ) : !log ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No decision log was recorded for this case.</p>
          ) : (
            <div className="space-y-4 text-sm">
              <div className="rounded-lg border border-primary/30 bg-primary/5 p-3">
                <p className="text-xs font-bold uppercase tracking-widest text-primary">Reasoning</p>
                <p className="mt-1">{log.reasoning ?? "—"}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <Stat label="Total score" value={`${Number(log.total_score).toFixed(1)} / 100`} highlight />
                <Stat label="Specialization" value={`${log.score_breakdown?.specialization ?? 0} / 40`} />
                <Stat label="Distance" value={`${log.score_breakdown?.distance ?? 0} / 30`} />
                <Stat label="Workload" value={`${log.score_breakdown?.workload ?? 0} / 20`} />
                <Stat label="Efficiency" value={`${log.score_breakdown?.efficiency ?? 0} / 10`} />
                <Stat label="Engine" value={log.engine_version} />
              </div>
              <div className="text-xs text-muted-foreground">
                Request <span className="font-mono">{log.request_id}</span> ·
                {" "}{new Date(log.created_at).toLocaleString()}
                {log.patient_lat != null && (
                  <> · Patient @ {log.patient_lat.toFixed(2)}, {log.patient_lng?.toFixed(2)}</>
                )}
              </div>
              {Array.isArray(log.ranked_candidates) && log.ranked_candidates.length > 0 && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-1.5">Ranked candidates</p>
                  <ul className="space-y-1.5">
                    {log.ranked_candidates.slice(0, 5).map((c: any, i: number) => (
                      <li key={i} className="rounded border border-border p-2 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold">#{i + 1} Dr. {c.name ?? "—"}</span>
                          <span className="text-primary font-bold">{Number(c.score).toFixed(1)}</span>
                        </div>
                        <span className="text-muted-foreground">{c.reason}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </SidebarProvider>
  );
};

const Stat = ({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) => (
  <div className={`rounded-lg border p-2.5 ${highlight ? "border-primary/40 bg-primary/5" : "border-border bg-card"}`}>
    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
    <p className={`mt-0.5 font-semibold ${highlight ? "text-primary" : ""}`}>{value}</p>
  </div>
);

export default DoctorCases;
