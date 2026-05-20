import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Loader2, CheckCircle2, XCircle, Clock, Stethoscope, Sparkles, Building2, Users,
  BadgeCheck, Activity, FileText, LayoutDashboard, CalendarDays, FilePlus2,
  Pill, MessageSquare, Bell, BarChart3, CalendarRange, FileBarChart, Settings,
  LogOut, Search, Siren, Star, AlertTriangle, ShieldCheck, Phone, MapPin,
  Ambulance, Brain, Mic, Tablet, FlaskConical, Truck, Save, Download,
  PenLine, Moon, Sun, Globe, KeyRound, History, Menu, X, TrendingUp,
  Heart, ClipboardList, Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "@/components/ui/card";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid,
  BarChart, Bar, LineChart, Line, PieChart, Pie, Cell, Legend,
} from "recharts";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/lib/theme";
import { supabase } from "@/integrations/supabase/client";
import { findNextFreeSlot, SLOTS_PER_DAY, SLOT_HOURS } from "@/lib/slots";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// ============================================================
// Doctor Dashboard – modern, modular, AI-ready hospital workspace
// Real data: appointments + doctor directory (Supabase).
// Mock placeholders: patients, records, prescriptions, analytics, etc.
// ============================================================

interface Appt {
  id: string;
  scheduled_at: string;
  reason: string | null;
  status: string;
  urgency: string;
  patient_id: string;
  hospital_id: string | null;
  attachments: any;
  hospitals?: { name: string; district: string | null } | null;
  patient_name?: string | null;
}

interface DoctorRow {
  user_id: string;
  full_name: string | null;
  specialization: string | null;
  hospital_id: string | null;
  is_verified: boolean;
  available: boolean;
  hospital_name?: string | null;
  todays_count?: number;
}

const NAV = [
  { id: "overview", label: "Dashboard", icon: LayoutDashboard },
  { id: "appointments", label: "Appointments", icon: CalendarDays },
  { id: "patients", label: "Patients", icon: Users },
  { id: "records", label: "Medical Records", icon: FileText },
  { id: "emergency", label: "Emergency", icon: Siren },
  { id: "prescriptions", label: "Prescriptions", icon: Pill },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "notifications", label: "Notifications", icon: Bell },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "schedule", label: "Availability", icon: CalendarRange },
  { id: "reports", label: "Reports", icon: FileBarChart },
  { id: "ai", label: "AI Assistant", icon: Brain },
  { id: "settings", label: "Settings", icon: Settings },
] as const;

type SectionId = typeof NAV[number]["id"];

const statusBadge = (s: string) =>
  s === "accepted" ? "bg-risk-low/15 text-risk-low border-risk-low/30" :
  s === "rejected" ? "bg-risk-high/15 text-risk-high border-risk-high/30" :
  s === "completed" ? "bg-primary/10 text-primary border-primary/30" :
  "bg-risk-medium/15 text-risk-medium border-risk-medium/30";

const urgencyRank: Record<string, number> = { emergency: 4, high: 3, normal: 2, low: 1 };

const DoctorDashboard = () => {
  const { user, signOut } = useAuth();
  const { theme, toggle } = useTheme();
  const [items, setItems] = useState<Appt[]>([]);
  const [doctors, setDoctors] = useState<DoctorRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<string | null>(null);
  const [section, setSection] = useState<SectionId>("overview");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const todayCount = useMemo(() => {
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(); end.setHours(23, 59, 59, 999);
    return items.filter((a) => {
      const t = new Date(a.scheduled_at).getTime();
      return a.status === "accepted" && t >= start.getTime() && t <= end.getTime();
    }).length;
  }, [items]);

  const pendingCount = items.filter((a) => a.status === "pending").length;
  const acceptedCount = items.filter((a) => a.status === "accepted").length;
  const completedCount = items.filter((a) => a.status === "completed").length;
  const emergencyCount = items.filter((a) => a.urgency === "emergency" && a.status !== "completed").length;

  const load = async () => {
    if (!user) return;
    setLoading(true);

    const [{ data: apptData }, { data: docData }, { data: hosps }] = await Promise.all([
      supabase
        .from("appointments")
        .select("*, hospitals(name, district)")
        .eq("doctor_id", user.id)
        .order("scheduled_at", { ascending: false }),
      supabase
        .from("doctor_profiles")
        .select("user_id, full_name, specialization, hospital_id, is_verified, available")
        .order("full_name"),
      supabase.from("hospitals").select("id,name"),
    ]);

    const list = (apptData ?? []) as any[];
    const patientIds = Array.from(new Set(list.map((a) => a.patient_id)));
    if (patientIds.length) {
      const { data: profs } = await supabase
        .from("profiles")
        .select("user_id, display_name")
        .in("user_id", patientIds);
      const map = new Map((profs ?? []).map((p: any) => [p.user_id, p.display_name]));
      list.forEach((a) => (a.patient_name = map.get(a.patient_id) ?? null));
    }

    list.sort((a, b) => {
      if ((a.status === "pending") !== (b.status === "pending")) return a.status === "pending" ? -1 : 1;
      const u = (urgencyRank[b.urgency] ?? 0) - (urgencyRank[a.urgency] ?? 0);
      if (u !== 0) return u;
      return new Date(a.scheduled_at).getTime() - new Date(b.scheduled_at).getTime();
    });
    setItems(list);

    const hospMap = new Map((hosps ?? []).map((h: any) => [h.id, h.name]));
    const docs = (docData ?? []) as DoctorRow[];
    const todayStart = new Date(); todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(); todayEnd.setHours(23, 59, 59, 999);
    await Promise.all(
      docs.map(async (d) => {
        d.hospital_name = d.hospital_id ? (hospMap.get(d.hospital_id) ?? null) : null;
        const { count } = await supabase
          .from("appointments")
          .select("id", { head: true, count: "exact" })
          .eq("doctor_id", d.user_id)
          .gte("scheduled_at", todayStart.toISOString())
          .lte("scheduled_at", todayEnd.toISOString())
          .eq("status", "accepted");
        d.todays_count = count ?? 0;
      })
    );
    setDoctors(docs);
    setLoading(false);
  };

  useEffect(() => { load(); /* eslint-disable-next-line */ }, [user]);

  const respond = async (a: Appt, status: "accepted" | "rejected") => {
    setActing(a.id);
    const patch: any = { status };

    if (status === "accepted") {
      const requestedDate = new Date(a.scheduled_at);
      const slot = await findNextFreeSlot(user!.id, requestedDate);
      if (!slot) {
        toast.error(`No free slot left on ${requestedDate.toDateString()} (max ${SLOTS_PER_DAY}/day).`);
        setActing(null);
        return;
      }
      patch.scheduled_at = slot.toISOString();
      patch.accepted_at = new Date().toISOString();
    }

    const { error } = await supabase.from("appointments").update(patch).eq("id", a.id);
    if (error) { toast.error(error.message); setActing(null); return; }

    await supabase.from("notifications").insert({
      user_id: a.patient_id,
      title: `Appointment ${status}`,
      body: status === "accepted"
        ? `Your doctor accepted. Time assigned: ${new Date(patch.scheduled_at).toLocaleString()}.`
        : `Your appointment was rejected.`,
      link: "/patient-dashboard",
    });
    toast.success(status === "accepted" ? `Accepted — ${new Date(patch.scheduled_at).toLocaleTimeString()}` : "Rejected");
    setActing(null);
    load();
  };

  const completeAppt = async (a: Appt) => {
    setActing(a.id);
    const { error } = await supabase
      .from("appointments")
      .update({ status: "completed", completed_at: new Date().toISOString() })
      .eq("id", a.id);
    if (error) toast.error(error.message);
    else toast.success("Marked completed");
    setActing(null);
    load();
  };

  return (
    <div className="min-h-screen flex w-full bg-background">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-40 bg-foreground/30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed lg:sticky top-0 left-0 z-50 h-screen w-64 shrink-0 border-r border-sidebar-border bg-sidebar-background flex flex-col transition-transform",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        )}
      >
        <div className="h-16 px-5 flex items-center gap-2 border-b border-sidebar-border">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-hero-gradient shadow-glow">
            <Activity className="h-5 w-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          <div className="leading-tight">
            <p className="font-display font-bold text-sm">MediRoute AI</p>
            <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Clinician Suite</p>
          </div>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
          {NAV.map((it) => {
            const Icon = it.icon;
            const active = section === it.id;
            return (
              <button
                key={it.id}
                onClick={() => { setSection(it.id); setSidebarOpen(false); }}
                className={cn(
                  "w-full group flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-smooth",
                  active
                    ? "bg-primary/10 text-primary font-medium shadow-soft"
                    : "text-sidebar-foreground hover:bg-sidebar-accent"
                )}
              >
                <Icon className={cn("h-4 w-4", active && "text-primary")} />
                <span>{it.label}</span>
                {it.id === "appointments" && pendingCount > 0 && (
                  <Badge className="ml-auto h-5 bg-primary text-primary-foreground">{pendingCount}</Badge>
                )}
                {it.id === "emergency" && emergencyCount > 0 && (
                  <Badge className="ml-auto h-5 bg-risk-high text-white">{emergencyCount}</Badge>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border">
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-sidebar-foreground hover:bg-sidebar-accent"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-30 h-16 border-b border-border bg-card/80 backdrop-blur flex items-center gap-3 px-4 lg:px-6">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)}>
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-base sm:text-lg truncate">
              {NAV.find((n) => n.id === section)?.label}
            </h1>
            <p className="text-[11px] text-muted-foreground hidden sm:block">
              Welcome back, Dr. {user?.email?.split("@")[0] ?? "Clinician"} · {new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
            </p>
          </div>
          <div className="hidden md:flex items-center gap-2 max-w-xs flex-1">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
              <Input placeholder="Search patients, records…" className="pl-9 h-9" />
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={toggle} aria-label="Toggle theme">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          <Button variant="ghost" size="icon" onClick={() => setSection("notifications")} className="relative">
            <Bell className="h-4 w-4" />
            {pendingCount > 0 && <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-risk-high animate-pulse-soft" />}
          </Button>
        </header>

        <main className="flex-1 overflow-y-auto p-4 lg:p-6 animate-fade-in">
          {loading && section === "overview" ? (
            <div className="grid place-items-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : (
            <>
              {section === "overview" && (
                <Overview
                  todayCount={todayCount}
                  pendingCount={pendingCount}
                  acceptedCount={acceptedCount}
                  completedCount={completedCount}
                  emergencyCount={emergencyCount}
                  patients={new Set(items.map((i) => i.patient_id)).size}
                  doctors={doctors.length}
                  items={items}
                  onJump={setSection}
                />
              )}
              {section === "appointments" && (
                <AppointmentsSection items={items} acting={acting} respond={respond} complete={completeAppt} />
              )}
              {section === "patients" && <PatientsSection items={items} />}
              {section === "records" && <RecordsSection />}
              {section === "emergency" && <EmergencySection items={items.filter((i) => i.urgency === "emergency" || i.urgency === "high")} />}
              {section === "prescriptions" && <PrescriptionsSection />}
              {section === "messages" && <MessagesSection />}
              {section === "notifications" && <NotificationsSection />}
              {section === "analytics" && <AnalyticsSection items={items} />}
              {section === "schedule" && <AvailabilitySection />}
              {section === "reports" && <ReportsSection items={items} />}
              {section === "ai" && <AISection />}
              {section === "settings" && <SettingsSection />}
            </>
          )}
        </main>
      </div>
    </div>
  );
};

// ============================================================
// SECTION: Overview
// ============================================================
const Overview = ({
  todayCount, pendingCount, acceptedCount, completedCount, emergencyCount, patients, doctors, items, onJump,
}: {
  todayCount: number; pendingCount: number; acceptedCount: number; completedCount: number;
  emergencyCount: number; patients: number; doctors: number; items: Appt[];
  onJump: (s: SectionId) => void;
}) => {
  const stats = [
    { label: "Total Patients", value: patients, icon: Users, trend: "+12%", color: "text-primary" },
    { label: "Today's Appointments", value: `${todayCount}/${SLOTS_PER_DAY}`, icon: CalendarDays, trend: `${SLOTS_PER_DAY - todayCount} free`, color: "text-accent" },
    { label: "Pending Requests", value: pendingCount, icon: ClipboardList, trend: pendingCount > 0 ? "needs review" : "all clear", color: "text-risk-medium" },
    { label: "Emergency Cases", value: emergencyCount, icon: Siren, trend: emergencyCount > 0 ? "urgent" : "stable", color: "text-risk-high" },
    { label: "Completed", value: completedCount, icon: CheckCircle2, trend: "+8% wk", color: "text-risk-low" },
    { label: "Doctor Rating", value: "4.9", icon: Star, trend: "★★★★★", color: "text-primary" },
    { label: "Active Consultations", value: acceptedCount, icon: Video, trend: "in progress", color: "text-accent" },
    { label: "Network Doctors", value: doctors, icon: Stethoscope, trend: "global", color: "text-primary" },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s, i) => {
          const Icon = s.icon;
          return (
            <Card key={i} className="group hover:shadow-elegant transition-smooth hover:-translate-y-0.5 border-border bg-card-gradient overflow-hidden relative">
              <div className="absolute inset-0 bg-mesh opacity-0 group-hover:opacity-30 transition-smooth" />
              <CardContent className="p-5 relative">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] uppercase tracking-widest text-muted-foreground">{s.label}</p>
                    <p className="mt-2 font-display text-3xl font-bold">{s.value}</p>
                    <p className={cn("mt-1 text-[11px] flex items-center gap-1", s.color)}>
                      <TrendingUp className="h-3 w-3" /> {s.trend}
                    </p>
                  </div>
                  <div className={cn("h-10 w-10 grid place-items-center rounded-xl bg-primary/10", s.color)}>
                    <Icon className="h-5 w-5" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2 border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Activity className="h-4 w-4 text-primary" /> Weekly activity</CardTitle>
            <CardDescription>Appointments handled in the last 7 days</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <AreaChart data={mockWeekly}>
                <defs>
                  <linearGradient id="cArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="d" stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
                <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
                <Area type="monotone" dataKey="visits" stroke="hsl(var(--primary))" fill="url(#cArea)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2"><Heart className="h-4 w-4 text-risk-high" /> Case priority mix</CardTitle>
          </CardHeader>
          <CardContent className="h-64">
            <ResponsiveContainer>
              <PieChart>
                <Pie data={mockPriority} dataKey="value" nameKey="name" innerRadius={45} outerRadius={75} paddingAngle={3}>
                  {mockPriority.map((p, i) => <Cell key={i} fill={p.color} />)}
                </Pie>
                <Legend wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <Card className="border-border">
        <CardHeader className="pb-3 flex-row items-center justify-between">
          <div>
            <CardTitle className="text-base">Latest queue</CardTitle>
            <CardDescription>Pending and recent appointments</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => onJump("appointments")}>Open queue</Button>
        </CardHeader>
        <CardContent>
          {items.slice(0, 5).length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">No appointments yet.</p>
          ) : (
            <div className="space-y-2">
              {items.slice(0, 5).map((a) => (
                <div key={a.id} className="flex items-center gap-3 rounded-xl border border-border p-3 hover:bg-muted/40 transition-smooth">
                  <div className="h-9 w-9 grid place-items-center rounded-full bg-primary/10 text-primary font-semibold text-sm">
                    {(a.patient_name ?? "P")[0]}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{a.patient_name ?? "Patient"}</p>
                    <p className="text-[11px] text-muted-foreground truncate">{a.reason ?? "No reason"}</p>
                  </div>
                  <Badge variant="outline" className={statusBadge(a.status)}>{a.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

// ============================================================
// SECTION: Appointments
// ============================================================
const AppointmentsSection = ({
  items, acting, respond, complete,
}: {
  items: Appt[]; acting: string | null;
  respond: (a: Appt, s: "accepted" | "rejected") => void;
  complete: (a: Appt) => void;
}) => {
  const [filter, setFilter] = useState<"all" | "today" | "upcoming" | "completed" | "cancelled">("all");
  const filtered = useMemo(() => {
    const now = new Date();
    const start = new Date(); start.setHours(0, 0, 0, 0);
    const end = new Date(); end.setHours(23, 59, 59, 999);
    return items.filter((a) => {
      const t = new Date(a.scheduled_at);
      if (filter === "today") return t >= start && t <= end;
      if (filter === "upcoming") return t > now && a.status !== "completed" && a.status !== "rejected";
      if (filter === "completed") return a.status === "completed";
      if (filter === "cancelled") return a.status === "rejected";
      return true;
    });
  }, [items, filter]);

  return (
    <Card className="border-border">
      <CardHeader className="flex-row items-center justify-between flex-wrap gap-3">
        <div>
          <CardTitle className="text-base">Appointments</CardTitle>
          <CardDescription>Accept, reject, or complete patient requests</CardDescription>
        </div>
        <Tabs value={filter} onValueChange={(v) => setFilter(v as any)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="today">Today</TabsTrigger>
            <TabsTrigger value="upcoming">Upcoming</TabsTrigger>
            <TabsTrigger value="completed">Completed</TabsTrigger>
            <TabsTrigger value="cancelled">Cancelled</TabsTrigger>
          </TabsList>
        </Tabs>
      </CardHeader>
      <CardContent className="p-0">
        {filtered.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">No appointments in this view.</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Patient</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Reports</TableHead>
                  <TableHead>Urgency</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((a) => (
                  <TableRow key={a.id} className="hover:bg-muted/40">
                    <TableCell className="font-medium">{a.patient_name ?? "Patient"}</TableCell>
                    <TableCell className="text-xs">
                      <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" />
                        {a.status === "accepted" ? new Date(a.scheduled_at).toLocaleString() : new Date(a.scheduled_at).toDateString()}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs max-w-[200px] truncate">{a.reason || "—"}</TableCell>
                    <TableCell className="text-xs">
                      {Array.isArray(a.attachments) && a.attachments.length > 0 ? (
                        <span className="inline-flex items-center gap-1 text-primary"><FileText className="h-3 w-3" />{a.attachments.length}</span>
                      ) : "—"}
                    </TableCell>
                    <TableCell><Badge variant="outline">{a.urgency}</Badge></TableCell>
                    <TableCell><Badge variant="outline" className={statusBadge(a.status)}>{a.status}</Badge></TableCell>
                    <TableCell className="text-right">
                      {a.status === "pending" ? (
                        <div className="flex justify-end gap-1.5">
                          <Button size="sm" variant="hero" disabled={acting === a.id} onClick={() => respond(a, "accepted")}>
                            <CheckCircle2 className="h-3.5 w-3.5" /> Accept
                          </Button>
                          <Button size="sm" variant="outline" disabled={acting === a.id} onClick={() => respond(a, "rejected")}>
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </Button>
                        </div>
                      ) : a.status === "accepted" ? (
                        <Button size="sm" variant="outline" disabled={acting === a.id} onClick={() => complete(a)}>
                          Complete
                        </Button>
                      ) : <span className="text-xs text-muted-foreground">—</span>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};

// ============================================================
// SECTION: Patients
// ============================================================
const PatientsSection = ({ items }: { items: Appt[] }) => {
  const patients = useMemo(() => {
    const map = new Map<string, { id: string; name: string; visits: number; lastReason: string | null; lastDate: string }>();
    items.forEach((a) => {
      const ex = map.get(a.patient_id);
      if (ex) ex.visits += 1;
      else map.set(a.patient_id, { id: a.patient_id, name: a.patient_name ?? "Patient", visits: 1, lastReason: a.reason, lastDate: a.scheduled_at });
    });
    return Array.from(map.values());
  }, [items]);

  const [selected, setSelected] = useState<typeof patients[number] | null>(null);
  const [q, setQ] = useState("");
  const filtered = patients.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-1 border-border">
        <CardHeader>
          <CardTitle className="text-base">My Patients</CardTitle>
          <div className="relative mt-2">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
            <Input placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} className="pl-9 h-9" />
          </div>
        </CardHeader>
        <CardContent className="space-y-1.5 max-h-[500px] overflow-y-auto">
          {filtered.length === 0 ? <p className="text-sm text-muted-foreground text-center py-6">No patients yet.</p> :
            filtered.map((p) => (
              <button key={p.id} onClick={() => setSelected(p)}
                className={cn("w-full flex items-center gap-3 rounded-lg p-2.5 text-left transition-smooth hover:bg-muted",
                  selected?.id === p.id && "bg-primary/10")}>
                <div className="h-9 w-9 grid place-items-center rounded-full bg-primary/10 text-primary font-semibold text-sm">{p.name[0]}</div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium text-sm truncate">{p.name}</p>
                  <p className="text-[11px] text-muted-foreground">{p.visits} visit(s)</p>
                </div>
              </button>
            ))}
        </CardContent>
      </Card>

      <Card className="lg:col-span-2 border-border">
        <CardHeader>
          <CardTitle className="text-base">{selected ? selected.name : "Select a patient"}</CardTitle>
          <CardDescription>Profile, history, and consultation tools</CardDescription>
        </CardHeader>
        <CardContent>
          {!selected ? (
            <div className="grid place-items-center py-16 text-muted-foreground text-sm">
              <Users className="h-10 w-10 mb-2 opacity-40" />
              Pick a patient from the list to see their profile.
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <Field label="Age" value="34" />
                <Field label="Gender" value="—" />
                <Field label="Blood" value="O+" />
                <Field label="Allergies" value="Penicillin" />
                <Field label="History" value="Hypertension" />
                <Field label="Emergency" value="+1 555-0119" />
                <Field label="Visits" value={String(selected.visits)} />
                <Field label="Last visit" value={new Date(selected.lastDate).toLocaleDateString()} />
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Consultation notes</Label>
                  <Textarea rows={4} placeholder="Findings, observations…" className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Diagnosis</Label>
                  <Textarea rows={4} placeholder="Primary + differential…" className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Treatment plan</Label>
                  <Textarea rows={3} placeholder="Plan, follow-up…" className="mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Prescription</Label>
                  <Textarea rows={3} placeholder="Drug, dose, frequency…" className="mt-1" />
                </div>
              </div>
              <div className="flex gap-2 flex-wrap">
                <Button variant="hero" size="sm"><Save className="h-3.5 w-3.5" /> Save record</Button>
                <Button variant="outline" size="sm"><FilePlus2 className="h-3.5 w-3.5" /> Upload report</Button>
                <Button variant="outline" size="sm"><Download className="h-3.5 w-3.5" /> Export PDF</Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

const Field = ({ label, value }: { label: string; value: string }) => (
  <div className="rounded-lg border border-border p-2.5">
    <p className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</p>
    <p className="font-medium mt-0.5">{value}</p>
  </div>
);

// ============================================================
// SECTION: Records (mock timeline)
// ============================================================
const RecordsSection = () => (
  <div className="grid gap-4 lg:grid-cols-3">
    <Card className="lg:col-span-2 border-border">
      <CardHeader>
        <CardTitle className="text-base">Medical timeline</CardTitle>
        <CardDescription>Diagnoses & treatments across visits</CardDescription>
      </CardHeader>
      <CardContent>
        <ol className="relative border-l border-border ml-3 space-y-5">
          {mockTimeline.map((t, i) => (
            <li key={i} className="ml-5">
              <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary ring-4 ring-background" />
              <p className="text-[11px] text-muted-foreground">{t.date}</p>
              <p className="font-medium mt-0.5">{t.title}</p>
              <p className="text-sm text-muted-foreground">{t.detail}</p>
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
    <Card className="border-border">
      <CardHeader>
        <CardTitle className="text-base">Tools</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        <Button variant="outline" className="w-full justify-start"><FilePlus2 className="h-4 w-4" /> Create record</Button>
        <Button variant="outline" className="w-full justify-start"><FileText className="h-4 w-4" /> Upload report</Button>
        <Button variant="outline" className="w-full justify-start"><FlaskConical className="h-4 w-4" /> Order lab test</Button>
        <Button variant="outline" className="w-full justify-start"><Download className="h-4 w-4" /> Download PDF</Button>
        <Button variant="outline" className="w-full justify-start"><PenLine className="h-4 w-4" /> Private notes</Button>
      </CardContent>
    </Card>
  </div>
);

// ============================================================
// SECTION: Emergency
// ============================================================
const EmergencySection = ({ items }: { items: Appt[] }) => (
  <div className="space-y-4">
    <Card className="border-risk-high/40 bg-risk-high/5">
      <CardHeader className="flex-row items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 grid place-items-center rounded-xl bg-risk-high/15 text-risk-high">
            <Siren className="h-5 w-5" />
          </div>
          <div>
            <CardTitle className="text-base">Emergency response center</CardTitle>
            <CardDescription>{items.length} active high/emergency case(s)</CardDescription>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="destructive" size="sm"><Ambulance className="h-3.5 w-3.5" /> Request ambulance</Button>
          <Button variant="outline" size="sm"><Phone className="h-3.5 w-3.5" /> Hotline</Button>
        </div>
      </CardHeader>
    </Card>

    <div className="grid gap-3">
      {items.length === 0 ? (
        <Card className="border-border"><CardContent className="py-10 text-center text-sm text-muted-foreground">No emergency cases right now.</CardContent></Card>
      ) : items.map((a) => (
        <Card key={a.id} className={cn("border-l-4", a.urgency === "emergency" ? "border-l-risk-high" : "border-l-risk-medium")}>
          <CardContent className="p-4 flex items-center gap-4 flex-wrap">
            <div className="h-10 w-10 grid place-items-center rounded-full bg-risk-high/15 text-risk-high"><AlertTriangle className="h-5 w-5" /></div>
            <div className="flex-1 min-w-[160px]">
              <p className="font-semibold">{a.patient_name ?? "Patient"}</p>
              <p className="text-xs text-muted-foreground">{a.reason ?? "Critical case"}</p>
            </div>
            <div className="text-xs text-muted-foreground">
              <p className="flex items-center gap-1"><MapPin className="h-3 w-3" /> {a.hospitals?.name ?? "—"}</p>
              <p className="flex items-center gap-1"><Building2 className="h-3 w-3" /> {a.hospitals?.district ?? "—"}</p>
            </div>
            <Badge variant="outline" className="bg-risk-high/15 text-risk-high border-risk-high/30">{a.urgency}</Badge>
            <Button size="sm" variant="hero">Respond now</Button>
          </CardContent>
        </Card>
      ))}
    </div>
  </div>
);

// ============================================================
// SECTION: Prescriptions (mock)
// ============================================================
const PrescriptionsSection = () => {
  const [meds, setMeds] = useState<{ name: string; dose: string; freq: string }[]>([
    { name: "Amoxicillin", dose: "500mg", freq: "3× daily for 7 days" },
  ]);
  const [draft, setDraft] = useState({ name: "", dose: "", freq: "" });

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <Card className="lg:col-span-2 border-border">
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2"><Pill className="h-4 w-4 text-primary" /> Digital prescription</CardTitle>
          <CardDescription>Auto-saving draft · interaction warnings active</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid sm:grid-cols-3 gap-2">
            <Input placeholder="Medicine" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
            <Input placeholder="Dosage" value={draft.dose} onChange={(e) => setDraft({ ...draft, dose: e.target.value })} />
            <Input placeholder="Frequency" value={draft.freq} onChange={(e) => setDraft({ ...draft, freq: e.target.value })} />
          </div>
          <Button size="sm" variant="hero" onClick={() => {
            if (!draft.name) return;
            setMeds([...meds, draft]); setDraft({ name: "", dose: "", freq: "" });
            toast.success("Added to prescription");
          }}><FilePlus2 className="h-3.5 w-3.5" /> Add medicine</Button>

          <div className="rounded-xl border border-border divide-y divide-border">
            {meds.map((m, i) => (
              <div key={i} className="p-3 flex items-center gap-3">
                <Pill className="h-4 w-4 text-primary" />
                <div className="flex-1">
                  <p className="font-medium text-sm">{m.name}</p>
                  <p className="text-xs text-muted-foreground">{m.dose} · {m.freq}</p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => setMeds(meds.filter((_, j) => j !== i))}><X className="h-3.5 w-3.5" /></Button>
              </div>
            ))}
          </div>

          <div className="rounded-lg border border-risk-medium/30 bg-risk-medium/10 p-3 text-xs flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-risk-medium shrink-0 mt-0.5" />
            <span><strong>Interaction check:</strong> No major interactions detected for the current set.</span>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="hero" size="sm"><Save className="h-3.5 w-3.5" /> Sign & save</Button>
            <Button variant="outline" size="sm"><Download className="h-3.5 w-3.5" /> Export PDF</Button>
            <Button variant="outline" size="sm"><PenLine className="h-3.5 w-3.5" /> Add signature</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border">
        <CardHeader>
          <CardTitle className="text-base">Templates</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {["Common cold", "Hypertension routine", "Post-op pain", "Allergy panel"].map((t) => (
            <Button key={t} variant="outline" className="w-full justify-start text-sm">{t}</Button>
          ))}
        </CardContent>
      </Card>
    </div>
  );
};

// ============================================================
// SECTION: Messages (mock)
// ============================================================
const MessagesSection = () => (
  <div className="grid gap-4 lg:grid-cols-3 h-[calc(100vh-12rem)]">
    <Card className="border-border lg:col-span-1 flex flex-col">
      <CardHeader className="pb-3"><CardTitle className="text-base">Conversations</CardTitle></CardHeader>
      <CardContent className="flex-1 overflow-y-auto space-y-1">
        {mockChats.map((c) => (
          <button key={c.id} className="w-full flex items-center gap-3 p-2.5 rounded-lg hover:bg-muted text-left">
            <div className="relative">
              <div className="h-9 w-9 grid place-items-center rounded-full bg-primary/10 text-primary font-semibold text-sm">{c.name[0]}</div>
              {c.unread > 0 && <span className="absolute -top-0.5 -right-0.5 h-4 min-w-4 px-1 grid place-items-center rounded-full bg-risk-high text-white text-[9px] font-bold">{c.unread}</span>}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between"><p className="font-medium text-sm truncate">{c.name}</p><span className="text-[10px] text-muted-foreground">{c.time}</span></div>
              <p className="text-xs text-muted-foreground truncate">{c.last}</p>
            </div>
          </button>
        ))}
      </CardContent>
    </Card>
    <Card className="border-border lg:col-span-2 flex flex-col">
      <CardHeader className="pb-3 border-b">
        <CardTitle className="text-base flex items-center justify-between">
          Sarah Johnson
          <div className="flex gap-1">
            <Button size="icon" variant="ghost"><Phone className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost"><Video className="h-4 w-4" /></Button>
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex-1 overflow-y-auto space-y-3 p-4">
        {mockMessages.map((m, i) => (
          <div key={i} className={cn("max-w-[75%] rounded-2xl px-3.5 py-2 text-sm", m.me ? "ml-auto bg-primary text-primary-foreground" : "bg-muted")}>
            {m.text}
            <div className="text-[10px] opacity-70 mt-0.5">{m.time}</div>
          </div>
        ))}
      </CardContent>
      <div className="p-3 border-t flex gap-2">
        <Input placeholder="Type a message…" />
        <Button variant="hero">Send</Button>
      </div>
    </Card>
  </div>
);

// ============================================================
// SECTION: Notifications
// ============================================================
const NotificationsSection = () => {
  const { user } = useAuth();
  const [notes, setNotes] = useState<any[]>([]);
  useEffect(() => {
    if (!user) return;
    supabase.from("notifications").select("*").eq("user_id", user.id).order("created_at", { ascending: false }).limit(50)
      .then(({ data }) => setNotes(data ?? []));
  }, [user]);

  return (
    <Card className="border-border">
      <CardHeader><CardTitle className="text-base">Notifications</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {notes.length === 0 ? <p className="text-sm text-muted-foreground py-6 text-center">All caught up.</p> :
          notes.map((n) => (
            <div key={n.id} className="flex items-start gap-3 rounded-xl border border-border p-3">
              <div className={cn("h-8 w-8 grid place-items-center rounded-full", n.read ? "bg-muted" : "bg-primary/10 text-primary")}>
                <Bell className="h-4 w-4" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-muted-foreground">{n.body}</p>
                <p className="text-[10px] text-muted-foreground mt-1">{new Date(n.created_at).toLocaleString()}</p>
              </div>
            </div>
          ))}
      </CardContent>
    </Card>
  );
};

// ============================================================
// SECTION: Analytics
// ============================================================
const AnalyticsSection = ({ items }: { items: Appt[] }) => {
  const byMonth = useMemo(() => {
    const map = new Map<string, number>();
    items.forEach((a) => {
      const k = new Date(a.scheduled_at).toLocaleString("default", { month: "short" });
      map.set(k, (map.get(k) ?? 0) + 1);
    });
    return Array.from(map.entries()).map(([m, v]) => ({ m, v }));
  }, [items]);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Patient statistics</CardTitle></CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer>
            <BarChart data={mockWeekly}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="d" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="visits" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Appointment trends</CardTitle></CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer>
            <LineChart data={byMonth.length ? byMonth : mockMonths}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="m" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="v" stroke="hsl(var(--accent))" strokeWidth={2.5} dot={{ r: 4 }} />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Disease trends</CardTitle></CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer>
            <BarChart data={mockDiseases} layout="vertical">
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis type="number" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis dataKey="name" type="category" stroke="hsl(var(--muted-foreground))" fontSize={11} width={100} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Bar dataKey="v" fill="hsl(var(--accent))" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Emergency trends</CardTitle></CardHeader>
        <CardContent className="h-64">
          <ResponsiveContainer>
            <AreaChart data={mockMonths}>
              <defs><linearGradient id="er" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="hsl(var(--risk-high))" stopOpacity={0.4} /><stop offset="100%" stopColor="hsl(var(--risk-high))" stopOpacity={0} /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="m" stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={11} />
              <Tooltip contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }} />
              <Area type="monotone" dataKey="v" stroke="hsl(var(--risk-high))" fill="url(#er)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
};

// ============================================================
// SECTION: Availability
// ============================================================
const AvailabilitySection = () => {
  const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const [active, setActive] = useState<string[]>(["Mon", "Tue", "Wed", "Thu", "Fri"]);
  const [vacation, setVacation] = useState(false);
  const [emergency, setEmergency] = useState(true);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Working days</CardTitle></CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {days.map((d) => {
              const on = active.includes(d);
              return (
                <button key={d} onClick={() => setActive(on ? active.filter((x) => x !== d) : [...active, d])}
                  className={cn("h-12 w-12 rounded-full font-semibold text-sm transition-smooth",
                    on ? "bg-primary text-primary-foreground shadow-glow" : "bg-muted text-muted-foreground")}>
                  {d}
                </button>
              );
            })}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <div><Label className="text-xs">Start</Label><Input type="time" defaultValue="09:00" /></div>
            <div><Label className="text-xs">End</Label><Input type="time" defaultValue="18:00" /></div>
            <div><Label className="text-xs">Break start</Label><Input type="time" defaultValue="13:00" /></div>
            <div><Label className="text-xs">Break end</Label><Input type="time" defaultValue="14:00" /></div>
          </div>
        </CardContent>
      </Card>
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Modes</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <Toggle label="Vacation mode" desc="Pause new bookings" checked={vacation} onChange={setVacation} />
          <Toggle label="Emergency availability" desc="Receive urgent cases outside hours" checked={emergency} onChange={setEmergency} />
          <Toggle label="Telemedicine" desc="Allow video consultations" checked onChange={() => {}} />
          <p className="text-xs text-muted-foreground">Slots: {SLOT_HOURS.map((h) => `${String(h).padStart(2, "0")}:00`).join(" · ")}</p>
          <Button variant="hero"><Save className="h-4 w-4" /> Save schedule</Button>
        </CardContent>
      </Card>
    </div>
  );
};

const Toggle = ({ label, desc, checked, onChange }: { label: string; desc: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <div className="flex items-start justify-between rounded-xl border border-border p-3">
    <div>
      <p className="font-medium text-sm">{label}</p>
      <p className="text-xs text-muted-foreground">{desc}</p>
    </div>
    <Switch checked={checked} onCheckedChange={onChange} />
  </div>
);

// ============================================================
// SECTION: Reports
// ============================================================
const ReportsSection = ({ items }: { items: Appt[] }) => (
  <div className="grid gap-4 lg:grid-cols-2">
    <Card className="border-border">
      <CardHeader><CardTitle className="text-base">Generated reports</CardTitle></CardHeader>
      <CardContent className="space-y-2">
        {[
          { name: "Monthly activity report", date: "May 2026", size: "1.2 MB" },
          { name: "Patient outcomes Q1", date: "April 2026", size: "0.8 MB" },
          { name: "Emergency response audit", date: "April 2026", size: "0.5 MB" },
        ].map((r) => (
          <div key={r.name} className="flex items-center gap-3 rounded-xl border border-border p-3">
            <FileBarChart className="h-5 w-5 text-primary" />
            <div className="flex-1"><p className="text-sm font-medium">{r.name}</p><p className="text-xs text-muted-foreground">{r.date} · {r.size}</p></div>
            <Button size="sm" variant="outline"><Download className="h-3.5 w-3.5" /></Button>
          </div>
        ))}
      </CardContent>
    </Card>
    <Card className="border-border">
      <CardHeader><CardTitle className="text-base">Quick stats</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <Stat label="Total appointments" value={String(items.length)} />
        <Stat label="Completion rate" value={`${Math.round((items.filter((i) => i.status === "completed").length / Math.max(items.length, 1)) * 100)}%`} />
        <Stat label="Avg response time" value="12 min" />
        <Stat label="Patient satisfaction" value="4.9 / 5" />
      </CardContent>
    </Card>
  </div>
);

const Stat = ({ label, value }: { label: string; value: string }) => (
  <div className="flex items-center justify-between rounded-lg border border-border p-3">
    <span className="text-sm text-muted-foreground">{label}</span>
    <span className="font-display font-bold">{value}</span>
  </div>
);

// ============================================================
// SECTION: AI Assistant
// ============================================================
const AISection = () => (
  <div className="grid gap-4 lg:grid-cols-2">
    <Card className="border-border bg-card-gradient relative overflow-hidden">
      <div className="absolute inset-0 bg-mesh opacity-30" />
      <CardHeader className="relative">
        <CardTitle className="text-base flex items-center gap-2"><Brain className="h-4 w-4 text-primary" /> AI disease prediction</CardTitle>
        <CardDescription>Symptom-driven differential diagnosis</CardDescription>
      </CardHeader>
      <CardContent className="relative space-y-3">
        <Textarea placeholder="Enter symptoms: e.g. 'persistent cough, mild fever, fatigue 5 days'…" rows={3} />
        <Button variant="hero"><Sparkles className="h-4 w-4" /> Run analysis</Button>
        <div className="space-y-2 mt-2">
          {mockPredictions.map((p) => (
            <div key={p.name} className="rounded-xl border border-border p-3">
              <div className="flex justify-between text-sm font-medium"><span>{p.name}</span><span className="text-primary">{p.score}%</span></div>
              <Progress value={p.score} className="h-1.5 mt-1.5" />
              <p className="text-xs text-muted-foreground mt-1.5">Recommended: {p.tests}</p>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>

    <div className="space-y-4">
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-risk-medium" /> Risk detection</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {mockRisks.map((r) => (
            <div key={r.label} className="flex items-center gap-3"><Progress value={r.value} className="h-2 flex-1" /><span className="text-sm font-medium w-32 text-right">{r.label}</span></div>
          ))}
        </CardContent>
      </Card>
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Smart tools</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-2">
          <Button variant="outline"><Mic className="h-4 w-4" /> Voice diagnosis</Button>
          <Button variant="outline"><FlaskConical className="h-4 w-4" /> Lab request</Button>
          <Button variant="outline"><Truck className="h-4 w-4" /> Pharmacy</Button>
          <Button variant="outline"><Tablet className="h-4 w-4" /> Wearables</Button>
        </CardContent>
      </Card>
    </div>
  </div>
);

// ============================================================
// SECTION: Settings
// ============================================================
const SettingsSection = () => {
  const { user } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Profile</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div><Label className="text-xs">Display name</Label><Input defaultValue={user?.email?.split("@")[0] ?? ""} /></div>
          <div><Label className="text-xs">Email</Label><Input defaultValue={user?.email ?? ""} disabled /></div>
          <div><Label className="text-xs">Phone</Label><Input placeholder="+1 555-…" /></div>
          <Button variant="hero"><Save className="h-4 w-4" /> Save</Button>
        </CardContent>
      </Card>

      <Card className="border-border">
        <CardHeader><CardTitle className="text-base">Preferences</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <Toggle label="Email notifications" desc="Daily summary + alerts" checked onChange={() => {}} />
          <Toggle label="SMS alerts" desc="Critical events only" checked={false} onChange={() => {}} />
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div><p className="font-medium text-sm">Theme</p><p className="text-xs text-muted-foreground">Light / Dark</p></div>
            <Button size="sm" variant="outline" onClick={toggle}>{theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />} {theme}</Button>
          </div>
          <div className="flex items-center justify-between rounded-xl border border-border p-3">
            <div><p className="font-medium text-sm">Language</p><p className="text-xs text-muted-foreground">Interface language</p></div>
            <Select defaultValue="en"><SelectTrigger className="w-32"><SelectValue /></SelectTrigger><SelectContent>
              <SelectItem value="en">English</SelectItem><SelectItem value="fr">Français</SelectItem><SelectItem value="es">Español</SelectItem>
            </SelectContent></Select>
          </div>
        </CardContent>
      </Card>

      <Card className="border-border lg:col-span-2">
        <CardHeader><CardTitle className="text-base flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-risk-low" /> Security</CardTitle></CardHeader>
        <CardContent className="grid sm:grid-cols-2 gap-3">
          <Button variant="outline" className="justify-start h-auto py-3"><KeyRound className="h-4 w-4" /><div className="text-left"><div className="text-sm font-medium">Change password</div><div className="text-xs text-muted-foreground">Update credentials</div></div></Button>
          <Button variant="outline" className="justify-start h-auto py-3"><ShieldCheck className="h-4 w-4" /><div className="text-left"><div className="text-sm font-medium">Two-factor auth</div><div className="text-xs text-muted-foreground">Add 2FA</div></div></Button>
          <Button variant="outline" className="justify-start h-auto py-3"><History className="h-4 w-4" /><div className="text-left"><div className="text-sm font-medium">Access logs</div><div className="text-xs text-muted-foreground">Review sessions</div></div></Button>
          <Button variant="outline" className="justify-start h-auto py-3"><Globe className="h-4 w-4" /><div className="text-left"><div className="text-sm font-medium">Active sessions</div><div className="text-xs text-muted-foreground">Devices signed in</div></div></Button>
        </CardContent>
      </Card>
    </div>
  );
};

// ============================================================
// MOCK DATA
// ============================================================
const mockWeekly = [
  { d: "Mon", visits: 8 }, { d: "Tue", visits: 12 }, { d: "Wed", visits: 9 },
  { d: "Thu", visits: 14 }, { d: "Fri", visits: 11 }, { d: "Sat", visits: 6 }, { d: "Sun", visits: 4 },
];
const mockMonths = [
  { m: "Jan", v: 42 }, { m: "Feb", v: 51 }, { m: "Mar", v: 60 },
  { m: "Apr", v: 48 }, { m: "May", v: 72 }, { m: "Jun", v: 65 },
];
const mockPriority = [
  { name: "Routine", value: 60, color: "hsl(var(--primary))" },
  { name: "High", value: 25, color: "hsl(var(--risk-medium))" },
  { name: "Emergency", value: 15, color: "hsl(var(--risk-high))" },
];
const mockDiseases = [
  { name: "Hypertension", v: 28 }, { name: "Diabetes", v: 22 },
  { name: "Asthma", v: 14 }, { name: "Migraine", v: 9 }, { name: "Anemia", v: 6 },
];
const mockTimeline = [
  { date: "May 2, 2026", title: "Follow-up consultation", detail: "BP 128/82, recommended low-sodium diet." },
  { date: "Apr 15, 2026", title: "Lab results reviewed", detail: "HbA1c 6.4 — borderline; continue metformin." },
  { date: "Mar 28, 2026", title: "Initial visit", detail: "Symptoms: fatigue, headache. Suspected stress + diet." },
];
const mockChats = [
  { id: 1, name: "Sarah Johnson", last: "Thank you doctor!", time: "2m", unread: 0 },
  { id: 2, name: "Michael Chen", last: "When should I take the meds?", time: "1h", unread: 2 },
  { id: 3, name: "Aisha Patel", last: "Sending lab report now…", time: "3h", unread: 1 },
];
const mockMessages = [
  { me: false, text: "Hello doctor, I've been feeling much better since starting the new medication.", time: "10:14" },
  { me: true, text: "Great to hear, Sarah. Any side effects?", time: "10:15" },
  { me: false, text: "Just slight dizziness in the morning.", time: "10:17" },
  { me: true, text: "That's normal in the first week. Let's monitor for 5 more days.", time: "10:18" },
];
const mockPredictions = [
  { name: "Acute bronchitis", score: 76, tests: "CBC, chest X-ray" },
  { name: "Viral pneumonia", score: 52, tests: "PCR panel, oximetry" },
  { name: "Asthma exacerbation", score: 31, tests: "Peak flow, spirometry" },
];
const mockRisks = [
  { label: "Cardiovascular", value: 35 },
  { label: "Diabetes", value: 22 },
  { label: "Respiratory", value: 58 },
  { label: "Mental health", value: 18 },
];

export default DoctorDashboard;
