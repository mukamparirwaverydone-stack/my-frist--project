import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AlertTriangle, CheckCircle2, FileText, Loader2, Printer, Stethoscope, User as UserIcon } from "lucide-react";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DoctorSidebar } from "@/components/DoctorSidebar";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

type Profile = { display_name: string | null; age: number | null; gender: string | null; allergies: string | null };
type ScanRow = {
  id: string;
  user_id: string;
  scan_type: string;
  image_url: string | null;
  symptoms: string | null;
  ai_result: any;
  risk: string | null;
  doctor_reviewed: boolean;
  doctor_notes: string | null;
  final_diagnosis: string | null;
  treatment_plan: string | null;
  created_at: string;
  profile?: Profile | null;
};

const Doctor = () => {
  const { t } = useI18n();
  const { user } = useAuth();
  const [params] = useSearchParams();
  const filter = params.get("filter") ?? "new";
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<ScanRow | null>(null);
  const [diagnosis, setDiagnosis] = useState("");
  const [treatment, setTreatment] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data: rows } = await supabase
      .from("scans")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    const list = (rows ?? []) as ScanRow[];
    // hydrate profiles
    const userIds = Array.from(new Set(list.map((s) => s.user_id)));
    if (userIds.length) {
      const { data: profiles } = await supabase
        .from("profiles")
        .select("user_id, display_name, age, gender, allergies")
        .in("user_id", userIds);
      const map = new Map((profiles ?? []).map((p: any) => [p.user_id, p]));
      list.forEach((s) => (s.profile = map.get(s.user_id) ?? null));
    }
    setScans(list);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (filter === "high") return scans.filter((s) => s.risk === "high");
    if (filter === "reviewed") return scans.filter((s) => s.doctor_reviewed);
    if (filter === "all") return scans;
    return scans.filter((s) => !s.doctor_reviewed);
  }, [scans, filter]);

  const openCase = (s: ScanRow) => {
    setSelected(s);
    setDiagnosis(s.final_diagnosis ?? s.ai_result?.possibleConditions?.[0]?.name ?? "");
    setTreatment(s.treatment_plan ?? "");
    setNotes(s.doctor_notes ?? "");
  };

  const saveReview = async () => {
    if (!selected || !user) return;
    setSaving(true);
    const { error } = await supabase
      .from("scans")
      .update({
        doctor_reviewed: true,
        doctor_id: user.id,
        final_diagnosis: diagnosis,
        treatment_plan: treatment,
        doctor_notes: notes,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", selected.id);
    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "doctor_review",
      entity_type: "scan",
      entity_id: selected.id,
      metadata: { diagnosis, has_treatment: !!treatment },
    });
    toast.success(t("doctor.review.saved"));
    setSaving(false);
    setSelected(null);
    load();
  };

  const confirmAi = () => {
    const top = selected?.ai_result?.possibleConditions?.[0];
    if (top) setDiagnosis(top.name);
  };

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <DoctorSidebar />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b border-border bg-card/50 flex items-center px-4 gap-3">
            <SidebarTrigger />
            <div>
              <h1 className="font-semibold">{t("doctor.title")}</h1>
              <p className="text-xs text-muted-foreground">{t("doctor.subtitle")}</p>
            </div>
          </header>

          <div className="flex-1 grid lg:grid-cols-[380px,1fr] min-h-0">
            {/* Cases list */}
            <aside className="border-r border-border overflow-y-auto bg-card/30">
              <div className="p-4 sticky top-0 bg-card/80 backdrop-blur border-b border-border z-10">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {filter === "new" && t("doctor.cases.new")}
                  {filter === "all" && t("doctor.cases.all")}
                  {filter === "high" && t("doctor.cases.urgent")}
                  {filter === "reviewed" && t("doctor.cases.reviewed")}
                  {" "}· {filtered.length}
                </p>
              </div>
              {loading ? (
                <div className="p-8 grid place-items-center">
                  <Loader2 className="h-5 w-5 animate-spin text-primary" />
                </div>
              ) : filtered.length === 0 ? (
                <p className="p-8 text-sm text-muted-foreground text-center">{t("doctor.empty")}</p>
              ) : (
                <ul className="p-2 space-y-1.5">
                  {filtered.map((s) => {
                    const top = s.ai_result?.possibleConditions?.[0];
                    const active = selected?.id === s.id;
                    return (
                      <li key={s.id}>
                        <button
                          onClick={() => openCase(s)}
                          className={cn(
                            "w-full text-left p-3 rounded-xl border transition-smooth flex gap-3",
                            active
                              ? "border-primary bg-primary/5"
                              : "border-border hover:bg-muted/50"
                          )}
                        >
                          <div className="h-14 w-14 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                            {s.image_url && <img src={s.image_url} alt="" className="h-full w-full object-cover" />}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-1.5 mb-1">
                              {s.risk === "high" && (
                                <Badge className="bg-risk-high/15 text-risk-high border-risk-high/30 h-5 px-1.5">
                                  <AlertTriangle className="h-3 w-3 mr-1" />Urgent
                                </Badge>
                              )}
                              {s.risk === "medium" && (
                                <Badge className="bg-risk-medium/15 text-risk-medium border-risk-medium/30 h-5 px-1.5">Medium</Badge>
                              )}
                              {s.risk === "low" && (
                                <Badge className="bg-risk-low/15 text-risk-low border-risk-low/30 h-5 px-1.5">Low</Badge>
                              )}
                              {s.doctor_reviewed && <CheckCircle2 className="h-3.5 w-3.5 text-risk-low" />}
                            </div>
                            <p className="text-sm font-medium truncate">
                              {s.profile?.display_name ?? "Patient"} · {t(`scan.type.${s.scan_type}`)}
                            </p>
                            <p className="text-xs text-muted-foreground truncate">
                              {top?.name ?? "—"}
                            </p>
                            <p className="text-[10px] text-muted-foreground mt-0.5">
                              {new Date(s.created_at).toLocaleString()}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </aside>

            {/* Detail */}
            <section className="overflow-y-auto p-6 lg:p-8">
              {!selected ? (
                <div className="h-full grid place-items-center">
                  <div className="text-center">
                    <Stethoscope className="mx-auto h-10 w-10 text-muted-foreground" />
                    <p className="mt-3 text-muted-foreground">Select a case to review</p>
                  </div>
                </div>
              ) : (
                <div className="max-w-5xl mx-auto space-y-6 print:space-y-3">
                  {selected.risk === "high" && (
                    <div className="rounded-xl border border-risk-high/30 bg-risk-high/10 p-4 flex items-center gap-3">
                      <AlertTriangle className="h-5 w-5 text-risk-high" />
                      <p className="font-semibold text-risk-high">{t("doctor.review.urgent")}</p>
                    </div>
                  )}

                  <div className="grid lg:grid-cols-[1fr,1.2fr] gap-6">
                    <div className="rounded-2xl border border-border bg-card p-5">
                      <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                        <UserIcon className="h-4 w-4 text-primary" /> {t("doctor.review.patient")}
                      </h3>
                      <dl className="space-y-1.5 text-sm">
                        <div className="flex justify-between"><dt className="text-muted-foreground">Name</dt><dd>{selected.profile?.display_name ?? "—"}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Age</dt><dd>{selected.profile?.age ?? "—"}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Gender</dt><dd>{selected.profile?.gender ?? "—"}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Allergies</dt><dd className="text-right max-w-[60%] truncate">{selected.profile?.allergies ?? "—"}</dd></div>
                        <div className="flex justify-between"><dt className="text-muted-foreground">Symptoms</dt><dd className="text-right max-w-[60%]">{selected.symptoms ?? "—"}</dd></div>
                      </dl>

                      {selected.image_url && (
                        <div className="mt-4 rounded-xl overflow-hidden border border-border">
                          <img src={selected.image_url} alt="scan" className="w-full" />
                        </div>
                      )}
                    </div>

                    <div className="rounded-2xl border border-border bg-card p-5">
                      <h3 className="text-sm font-semibold mb-3">{t("doctor.review.ai")}</h3>
                      <div className="space-y-3">
                        {(selected.ai_result?.possibleConditions ?? []).slice(0, 4).map((c: any, i: number) => (
                          <div key={i} className="rounded-lg border border-border p-3">
                            <div className="flex items-center justify-between mb-1">
                              <p className="font-semibold text-sm">{c.name}</p>
                              <Badge variant="outline">{Math.round((c.confidence ?? 0) * 100)}%</Badge>
                            </div>
                            <p className="text-xs text-muted-foreground">{c.rationale}</p>
                          </div>
                        ))}
                      </div>

                      {selected.ai_result?.doctorGuidance && (
                        <div className="mt-5 space-y-3 text-sm">
                          {selected.ai_result.doctorGuidance.differential?.length > 0 && (
                            <div>
                              <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Differential</p>
                              <ul className="mt-1 list-disc pl-5 text-muted-foreground space-y-0.5">
                                {selected.ai_result.doctorGuidance.differential.map((d: string, i: number) => <li key={i}>{d}</li>)}
                              </ul>
                            </div>
                          )}
                          {selected.ai_result.doctorGuidance.investigations?.length > 0 && (
                            <div>
                              <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Investigations</p>
                              <ul className="mt-1 list-disc pl-5 text-muted-foreground space-y-0.5">
                                {selected.ai_result.doctorGuidance.investigations.map((d: string, i: number) => <li key={i}>{d}</li>)}
                              </ul>
                            </div>
                          )}
                          {selected.ai_result.doctorGuidance.medicationClasses?.length > 0 && (
                            <div>
                              <p className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">Doctor may consider</p>
                              <ul className="mt-1 list-disc pl-5 text-muted-foreground space-y-0.5">
                                {selected.ai_result.doctorGuidance.medicationClasses.map((d: string, i: number) => <li key={i}>{d}</li>)}
                              </ul>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-card p-5">
                    <h3 className="text-sm font-semibold mb-4">{t("doctor.review.decision")}</h3>
                    <div className="grid gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <Label htmlFor="diag">{t("doctor.review.diagnosis")}</Label>
                          <Button type="button" variant="ghost" size="sm" onClick={confirmAi}>
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {t("doctor.review.confirm")}
                          </Button>
                        </div>
                        <Input id="diag" value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} maxLength={300} />
                      </div>
                      <div>
                        <Label htmlFor="tx">{t("doctor.review.treatment")}</Label>
                        <Textarea id="tx" rows={3} value={treatment} onChange={(e) => setTreatment(e.target.value)} maxLength={2000} className="mt-1.5" />
                      </div>
                      <div>
                        <Label htmlFor="notes">{t("doctor.review.notes")}</Label>
                        <Textarea id="notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={2000} className="mt-1.5" />
                      </div>
                      <div className="flex gap-2 flex-wrap">
                        <Button variant="hero" onClick={saveReview} disabled={saving}>
                          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                          <FileText className="h-4 w-4" />
                          {t("doctor.review.save")}
                        </Button>
                        <Button variant="outline" onClick={() => window.print()}>
                          <Printer className="h-4 w-4" />
                          {t("doctor.review.print")}
                        </Button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </SidebarProvider>
  );
};

export default Doctor;
