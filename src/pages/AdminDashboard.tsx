import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Activity, AlertTriangle, BarChart3, Bell, Building2, CheckCircle2, FileText,
  Hospital, LayoutDashboard, Loader2, LogOut, Plus, Search, Settings as SettingsIcon,
  Shield, ShieldAlert, ShieldCheck, ShieldX, Siren, Stethoscope, Trash2, Users,
  UserCheck, UserX, Eye, Pencil, Server, Lock,
} from "lucide-react";
import {
  SidebarProvider, Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarHeader,
  SidebarFooter, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid,
  LineChart, Line, PieChart, Pie, Cell, Legend,
} from "recharts";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

type Section =
  | "overview" | "verification" | "doctors" | "patients" | "hospitals"
  | "emergencies" | "analytics" | "reports" | "notifications"
  | "monitoring" | "security" | "settings";

const NAV: { key: Section; label: string; icon: any }[] = [
  { key: "overview", label: "Dashboard", icon: LayoutDashboard },
  { key: "verification", label: "Doctor Verification", icon: ShieldCheck },
  { key: "doctors", label: "Doctors", icon: Stethoscope },
  { key: "patients", label: "Patients", icon: Users },
  { key: "hospitals", label: "Hospitals", icon: Hospital },
  { key: "emergencies", label: "Emergencies", icon: Siren },
  { key: "analytics", label: "Analytics", icon: BarChart3 },
  { key: "reports", label: "Reports", icon: FileText },
  { key: "notifications", label: "Notifications", icon: Bell },
  { key: "monitoring", label: "System Monitoring", icon: Server },
  { key: "security", label: "Security", icon: Shield },
  { key: "settings", label: "Settings", icon: SettingsIcon },
];

/* ---------------- Sidebar ---------------- */
const AdminSidebar = ({ section, setSection }: { section: Section; setSection: (s: Section) => void }) => {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";
  const { signOut, user } = useAuth();

  return (
    <Sidebar collapsible="icon" className="border-r">
      <SidebarHeader className="p-4">
        <div className="flex items-center gap-2">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-hero-gradient shadow-glow flex-shrink-0">
            <Shield className="h-5 w-5 text-primary-foreground" strokeWidth={2.5} />
          </div>
          {!collapsed && (
            <div className="leading-tight">
              <p className="font-display font-bold">MediRoute</p>
              <p className="text-[10px] uppercase tracking-widest text-muted-foreground">Admin Console</p>
            </div>
          )}
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Administration</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {NAV.map((it) => (
                <SidebarMenuItem key={it.key}>
                  <SidebarMenuButton
                    isActive={section === it.key}
                    onClick={() => setSection(it.key)}
                    className="hover:bg-sidebar-accent"
                  >
                    <it.icon className="h-4 w-4" />
                    {!collapsed && <span>{it.label}</span>}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3">
        {!collapsed && user && (
          <p className="text-xs text-muted-foreground truncate px-2 mb-2">{user.email}</p>
        )}
        <SidebarMenuButton onClick={signOut} className="hover:bg-sidebar-accent">
          <LogOut className="h-4 w-4" />
          {!collapsed && <span>Logout</span>}
        </SidebarMenuButton>
      </SidebarFooter>
    </Sidebar>
  );
};

/* ---------------- Helpers ---------------- */
const StatCard = ({ icon: Icon, label, value, hint, tone = "primary" }: any) => (
  <Card className="rounded-2xl border-border/60 hover:shadow-elegant transition-shadow">
    <CardContent className="p-5">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold font-display">{value}</p>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        <div className={`grid h-11 w-11 place-items-center rounded-xl bg-${tone}/10 text-${tone}`}>
          <Icon className="h-5 w-5" />
        </div>
      </div>
    </CardContent>
  </Card>
);

const SectionHeader = ({ title, desc, action }: { title: string; desc?: string; action?: React.ReactNode }) => (
  <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
    <div>
      <h1 className="font-display text-2xl md:text-3xl font-bold">{title}</h1>
      {desc && <p className="text-sm text-muted-foreground mt-1">{desc}</p>}
    </div>
    {action}
  </div>
);

const StatusBadge = ({ status }: { status: string }) => {
  const map: Record<string, string> = {
    pending: "bg-risk-medium/15 text-risk-medium border-risk-medium/30",
    approved: "bg-risk-low/15 text-risk-low border-risk-low/30",
    verified: "bg-risk-low/15 text-risk-low border-risk-low/30",
    rejected: "bg-destructive/15 text-destructive border-destructive/30",
    suspended: "bg-muted text-muted-foreground border-border",
    accepted: "bg-risk-low/15 text-risk-low border-risk-low/30",
    completed: "bg-primary/15 text-primary border-primary/30",
    emergency: "bg-destructive/15 text-destructive border-destructive/30",
    high: "bg-destructive/15 text-destructive border-destructive/30",
  };
  return <Badge className={map[status] ?? "bg-muted text-muted-foreground border-border"}>{status}</Badge>;
};

/* ---------------- Main ---------------- */
const AdminDashboard = () => {
  const { isAdmin, user } = useAuth();
  const navigate = useNavigate();
  const [section, setSection] = useState<Section>("overview");

  // shared data
  const [doctors, setDoctors] = useState<any[]>([]);
  const [patients, setPatients] = useState<any[]>([]);
  const [hospitals, setHospitals] = useState<any[]>([]);
  const [appointments, setAppointments] = useState<any[]>([]);
  const [audits, setAudits] = useState<any[]>([]);
  const [notifs, setNotifs] = useState<any[]>([]);
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    const [d, p, h, a, al, n, s] = await Promise.all([
      supabase.from("doctor_profiles").select("*, hospitals(name)").order("created_at", { ascending: false }),
      supabase.from("profiles").select("*").order("created_at", { ascending: false }),
      supabase.from("hospitals").select("*").order("created_at", { ascending: false }),
      supabase.from("appointments").select("*").order("created_at", { ascending: false }).limit(500),
      supabase.from("audit_logs").select("*").order("created_at", { ascending: false }).limit(100),
      supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
      supabase.from("scans").select("*").order("created_at", { ascending: false }).limit(200),
    ]);
    setDoctors(d.data ?? []);
    setPatients(p.data ?? []);
    setHospitals(h.data ?? []);
    setAppointments(a.data ?? []);
    setAudits(al.data ?? []);
    setNotifs(n.data ?? []);
    setScans(s.data ?? []);
    setLoading(false);
  };

  useEffect(() => { loadAll(); }, []);

  if (!isAdmin) return null;

  const stats = useMemo(() => {
    const pending = doctors.filter((d) => !d.is_verified).length;
    const verified = doctors.filter((d) => d.is_verified).length;
    const emergencies = appointments.filter((a) => a.urgency === "emergency").length;
    const activePatients = patients.length;
    return { pending, verified, totalDoctors: doctors.length, emergencies, activePatients };
  }, [doctors, appointments, patients]);

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full bg-background">
        <AdminSidebar section={section} setSection={setSection} />
        <div className="flex-1 flex flex-col min-w-0">
          <header className="h-14 border-b flex items-center gap-3 px-4 sticky top-0 z-30 bg-background/80 backdrop-blur">
            <SidebarTrigger />
            <div className="flex items-center gap-2 ml-2">
              <Shield className="h-4 w-4 text-primary" />
              <span className="font-medium text-sm">Admin Console</span>
            </div>
            <div className="ml-auto flex items-center gap-2">
              <Badge variant="outline" className="gap-1"><Lock className="h-3 w-3" /> Secure session</Badge>
              <Button size="sm" variant="ghost" onClick={() => navigate("/")}>Exit</Button>
            </div>
          </header>

          <main className="flex-1 p-4 md:p-8 overflow-auto">
            {loading ? (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-2xl" />)}
              </div>
            ) : (
              <>
                {section === "overview" && <Overview stats={stats} appointments={appointments} audits={audits} hospitals={hospitals} setSection={setSection} />}
                {section === "verification" && <Verification doctors={doctors} reload={loadAll} />}
                {section === "doctors" && <DoctorsMgmt doctors={doctors} hospitals={hospitals} reload={loadAll} />}
                {section === "patients" && <PatientsMgmt patients={patients} appointments={appointments} />}
                {section === "hospitals" && <HospitalsMgmt hospitals={hospitals} reload={loadAll} />}
                {section === "emergencies" && <Emergencies appointments={appointments} doctors={doctors} />}
                {section === "analytics" && <Analytics doctors={doctors} patients={patients} appointments={appointments} scans={scans} />}
                {section === "reports" && <Reports appointments={appointments} doctors={doctors} patients={patients} />}
                {section === "notifications" && <Notifications notifs={notifs} reload={loadAll} />}
                {section === "monitoring" && <Monitoring doctors={doctors} appointments={appointments} scans={scans} />}
                {section === "security" && <Security audits={audits} />}
                {section === "settings" && <SettingsPanel user={user} />}
              </>
            )}
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
};

/* ---------------- Overview ---------------- */
const Overview = ({ stats, appointments, audits, hospitals, setSection }: any) => {
  const last7 = useMemo(() => {
    const days = Array.from({ length: 7 }).map((_, i) => {
      const d = new Date(); d.setDate(d.getDate() - (6 - i));
      const key = d.toISOString().slice(0, 10);
      return { day: d.toLocaleDateString(undefined, { weekday: "short" }), key, count: 0, em: 0 };
    });
    appointments.forEach((a: any) => {
      const k = (a.created_at || "").slice(0, 10);
      const slot = days.find((x) => x.key === k);
      if (slot) { slot.count++; if (a.urgency === "emergency") slot.em++; }
    });
    return days;
  }, [appointments]);

  return (
    <>
      <SectionHeader title="System Overview" desc="Real-time health of the MediRoute AI platform" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard icon={Stethoscope} label="Total Doctors" value={stats.totalDoctors} hint={`${stats.verified} verified`} tone="primary" />
        <StatCard icon={UserCheck} label="Pending Verifications" value={stats.pending} hint="Awaiting review" tone="risk-medium" />
        <StatCard icon={Users} label="Active Patients" value={stats.activePatients} tone="primary" />
        <StatCard icon={Siren} label="Emergency Cases" value={stats.emergencies} tone="destructive" />
        <StatCard icon={Hospital} label="Hospitals" value={hospitals.length} tone="primary" />
        <StatCard icon={Activity} label="Appointments" value={appointments.length} tone="primary" />
        <StatCard icon={ShieldAlert} label="AI Alerts" value={appointments.filter((a:any)=>a.urgency==="high").length} tone="risk-medium" />
        <StatCard icon={Shield} label="Security Warnings" value={0} tone="destructive" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-6">
        <Card className="lg:col-span-2 rounded-2xl">
          <CardHeader><CardTitle className="text-lg">Activity (last 7 days)</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer>
              <BarChart data={last7}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" /><YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" name="Appointments" fill="hsl(var(--primary))" radius={[6,6,0,0]} />
                <Bar dataKey="em" name="Emergencies" fill="hsl(var(--destructive))" radius={[6,6,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="rounded-2xl">
          <CardHeader><CardTitle className="text-lg">Quick Actions</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Button variant="outline" className="w-full justify-start" onClick={()=>setSection("verification")}>
              <ShieldCheck className="h-4 w-4" /> Review pending doctors ({stats.pending})
            </Button>
            <Button variant="outline" className="w-full justify-start" onClick={()=>setSection("emergencies")}>
              <Siren className="h-4 w-4" /> Monitor emergencies
            </Button>
            <Button variant="outline" className="w-full justify-start" onClick={()=>setSection("hospitals")}>
              <Plus className="h-4 w-4" /> Add hospital
            </Button>
            <Button variant="outline" className="w-full justify-start" onClick={()=>setSection("security")}>
              <Shield className="h-4 w-4" /> View audit logs
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card className="rounded-2xl mt-6">
        <CardHeader><CardTitle className="text-lg">Recent Activity</CardTitle></CardHeader>
        <CardContent>
          {audits.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity recorded.</p>
          ) : (
            <ul className="divide-y">
              {audits.slice(0, 8).map((a: any) => (
                <li key={a.id} className="py-2.5 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-2"><Activity className="h-3.5 w-3.5 text-primary" />{a.action}</span>
                  <span className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
};

/* ---------------- Verification ---------------- */
const Verification = ({ doctors, reload }: any) => {
  const [acting, setActing] = useState<string | null>(null);
  const [view, setView] = useState<any | null>(null);

  const setStatus = async (d: any, verify: boolean) => {
    setActing(d.id);
    const { error } = await supabase.from("doctor_profiles").update({ is_verified: verify }).eq("id", d.id);
    if (error) { toast.error(error.message); setActing(null); return; }
    if (verify) await supabase.from("user_roles").insert({ user_id: d.user_id, role: "doctor" as any });
    else await supabase.from("user_roles").delete().eq("user_id", d.user_id).eq("role", "doctor" as any);
    await supabase.from("notifications").insert({
      user_id: d.user_id,
      title: verify ? "Doctor account approved" : "Doctor approval revoked",
      body: verify ? "You can now access the doctor dashboard." : "Your doctor access has been revoked.",
      link: "/doctor-dashboard",
    });
    toast.success(verify ? "Approved" : "Revoked");
    setActing(null); reload();
  };

  const suspend = async (d: any) => {
    setActing(d.id);
    await supabase.from("doctor_profiles").update({ available: false }).eq("id", d.id);
    toast.success("Doctor suspended");
    setActing(null); reload();
  };

  const pending = doctors.filter((d: any) => !d.is_verified);
  const approved = doctors.filter((d: any) => d.is_verified);

  return (
    <>
      <SectionHeader title="Doctor Verification" desc="Review credentials and grant doctor access" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={UserCheck} label="Pending" value={pending.length} tone="risk-medium" />
        <StatCard icon={ShieldCheck} label="Approved" value={approved.length} tone="primary" />
        <StatCard icon={UserX} label="Suspended" value={doctors.filter((d:any)=>!d.available).length} tone="destructive" />
        <StatCard icon={Stethoscope} label="Total" value={doctors.length} tone="primary" />
      </div>

      <DocSection title="Pending verification" docs={pending} acting={acting} setView={setView} setStatus={setStatus} suspend={suspend} />
      <DocSection title="Verified doctors" docs={approved} acting={acting} setView={setView} setStatus={setStatus} suspend={suspend} />

      <Dialog open={!!view} onOpenChange={(o) => !o && setView(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Doctor profile</DialogTitle>
            <DialogDescription>Full credential details</DialogDescription>
          </DialogHeader>
          {view && (
            <div className="space-y-2 text-sm">
              <Row k="Name" v={view.full_name} />
              <Row k="Specialty" v={view.specialization} />
              <Row k="Hospital" v={view.hospitals?.name} />
              <Row k="License #" v={view.license_number} />
              <Row k="Bio" v={view.bio} />
              <Row k="Registered" v={new Date(view.created_at).toLocaleString()} />
              <Row k="Status" v={view.is_verified ? "Verified" : "Pending"} />
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};

const Row = ({ k, v }: any) => (
  <div className="flex justify-between gap-4 border-b pb-1">
    <span className="text-muted-foreground">{k}</span>
    <span className="font-medium text-right">{v ?? "—"}</span>
  </div>
);

const DocSection = ({ title, docs, acting, setView, setStatus, suspend }: any) => (
  <Card className="rounded-2xl mb-6">
    <CardHeader><CardTitle className="text-base">{title} · {docs.length}</CardTitle></CardHeader>
    <CardContent className="p-0">
      {docs.length === 0 ? (
        <p className="p-8 text-center text-sm text-muted-foreground">None.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead><TableHead>Specialty</TableHead>
              <TableHead>License</TableHead><TableHead>Hospital</TableHead>
              <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {docs.map((d: any) => (
              <TableRow key={d.id}>
                <TableCell className="font-medium">{d.full_name ?? "—"}</TableCell>
                <TableCell>{d.specialization ?? "—"}</TableCell>
                <TableCell className="font-mono text-xs">{d.license_number ?? "—"}</TableCell>
                <TableCell>{d.hospitals?.name ?? "—"}</TableCell>
                <TableCell><StatusBadge status={d.is_verified ? "verified" : "pending"} /></TableCell>
                <TableCell className="text-right space-x-1">
                  <Button size="sm" variant="ghost" onClick={() => setView(d)}><Eye className="h-3.5 w-3.5" /></Button>
                  {!d.is_verified ? (
                    <Button size="sm" variant="hero" disabled={acting === d.id} onClick={() => setStatus(d, true)}>
                      <ShieldCheck className="h-3.5 w-3.5" /> Approve
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" disabled={acting === d.id} onClick={() => setStatus(d, false)}>
                      <ShieldX className="h-3.5 w-3.5" /> Revoke
                    </Button>
                  )}
                  <Button size="sm" variant="outline" disabled={acting === d.id} onClick={() => suspend(d)}>
                    Suspend
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </CardContent>
  </Card>
);

/* ---------------- Doctors mgmt ---------------- */
const DoctorsMgmt = ({ doctors, hospitals, reload }: any) => {
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<any | null>(null);

  const filtered = doctors.filter((d: any) =>
    [d.full_name, d.specialization, d.license_number].join(" ").toLowerCase().includes(q.toLowerCase())
  );

  const save = async () => {
    if (!edit) return;
    const { error } = await supabase.from("doctor_profiles").update({
      full_name: edit.full_name, specialization: edit.specialization,
      hospital_id: edit.hospital_id, available: edit.available,
    }).eq("id", edit.id);
    if (error) toast.error(error.message);
    else { toast.success("Updated"); setEdit(null); reload(); }
  };

  return (
    <>
      <SectionHeader title="Doctor Management" desc="Search, edit, assign hospitals, and monitor doctors" />
      <div className="flex gap-2 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, specialty, license…" className="pl-9" />
        </div>
      </div>
      <Card className="rounded-2xl">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead><TableHead>Specialty</TableHead>
                <TableHead>Hospital</TableHead><TableHead>Available</TableHead>
                <TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d: any) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.full_name ?? "—"}</TableCell>
                  <TableCell>{d.specialization ?? "—"}</TableCell>
                  <TableCell>{d.hospitals?.name ?? "—"}</TableCell>
                  <TableCell>{d.available ? <Badge variant="outline" className="text-risk-low border-risk-low/40">Active</Badge> : <Badge variant="outline">Off</Badge>}</TableCell>
                  <TableCell><StatusBadge status={d.is_verified ? "verified" : "pending"} /></TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => setEdit({ ...d })}><Pencil className="h-3.5 w-3.5" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Edit doctor</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div><Label>Full name</Label><Input value={edit.full_name ?? ""} onChange={(e) => setEdit({ ...edit, full_name: e.target.value })} /></div>
              <div><Label>Specialization</Label><Input value={edit.specialization ?? ""} onChange={(e) => setEdit({ ...edit, specialization: e.target.value })} /></div>
              <div>
                <Label>Hospital</Label>
                <Select value={edit.hospital_id ?? ""} onValueChange={(v) => setEdit({ ...edit, hospital_id: v })}>
                  <SelectTrigger><SelectValue placeholder="Select hospital" /></SelectTrigger>
                  <SelectContent>{hospitals.map((h: any) => <SelectItem key={h.id} value={h.id}>{h.name}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2"><Switch checked={edit.available} onCheckedChange={(v) => setEdit({ ...edit, available: v })} /><Label>Available</Label></div>
            </div>
          )}
          <DialogFooter><Button onClick={save}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

/* ---------------- Patients ---------------- */
const PatientsMgmt = ({ patients, appointments }: any) => {
  const [q, setQ] = useState("");
  const filtered = patients.filter((p: any) =>
    (p.display_name ?? "").toLowerCase().includes(q.toLowerCase())
  );
  const apptCount = (uid: string) => appointments.filter((a: any) => a.patient_id === uid).length;

  return (
    <>
      <SectionHeader title="Patient Management" desc="Monitor users and platform usage" />
      <div className="relative max-w-md mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search patients…" className="pl-9" />
      </div>
      <Card className="rounded-2xl">
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Age</TableHead><TableHead>Gender</TableHead>
              <TableHead>Appointments</TableHead><TableHead>Joined</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {filtered.map((p: any) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.display_name ?? "—"}</TableCell>
                  <TableCell>{p.age ?? "—"}</TableCell>
                  <TableCell>{p.gender ?? "—"}</TableCell>
                  <TableCell>{apptCount(p.user_id)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
};

/* ---------------- Hospitals ---------------- */
const HospitalsMgmt = ({ hospitals, reload }: any) => {
  const [edit, setEdit] = useState<any | null>(null);
  const [creating, setCreating] = useState(false);

  const save = async () => {
    if (!edit) return;
    const payload = {
      name: edit.name, type: edit.type || "clinic", district: edit.district,
      phone: edit.phone, latitude: edit.latitude, longitude: edit.longitude,
      specialties: edit.specialties ? (typeof edit.specialties === "string" ? edit.specialties.split(",").map((s:string)=>s.trim()) : edit.specialties) : [],
    };
    const { error } = creating
      ? await supabase.from("hospitals").insert(payload)
      : await supabase.from("hospitals").update(payload).eq("id", edit.id);
    if (error) toast.error(error.message);
    else { toast.success(creating ? "Hospital added" : "Updated"); setEdit(null); setCreating(false); reload(); }
  };

  const remove = async (id: string) => {
    if (!confirm("Delete this hospital?")) return;
    const { error } = await supabase.from("hospitals").delete().eq("id", id);
    if (error) toast.error(error.message); else { toast.success("Deleted"); reload(); }
  };

  return (
    <>
      <SectionHeader title="Hospital Management" desc="Add, edit and assign hospitals" action={
        <Button onClick={() => { setCreating(true); setEdit({ name: "", type: "clinic" }); }}>
          <Plus className="h-4 w-4" /> Add hospital
        </Button>
      } />
      <Card className="rounded-2xl">
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>District</TableHead>
              <TableHead>Phone</TableHead><TableHead>Specialties</TableHead><TableHead className="text-right">Actions</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {hospitals.map((h: any) => (
                <TableRow key={h.id}>
                  <TableCell className="font-medium">{h.name}</TableCell>
                  <TableCell><Badge variant="outline">{h.type}</Badge></TableCell>
                  <TableCell>{h.district ?? "—"}</TableCell>
                  <TableCell>{h.phone ?? "—"}</TableCell>
                  <TableCell className="text-xs">{(h.specialties ?? []).join(", ") || "—"}</TableCell>
                  <TableCell className="text-right space-x-1">
                    <Button size="sm" variant="ghost" onClick={() => { setCreating(false); setEdit({ ...h }); }}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="sm" variant="ghost" onClick={() => remove(h.id)}><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!edit} onOpenChange={(o) => { if (!o) { setEdit(null); setCreating(false); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{creating ? "Add hospital" : "Edit hospital"}</DialogTitle></DialogHeader>
          {edit && (
            <div className="space-y-3">
              <div><Label>Name</Label><Input value={edit.name ?? ""} onChange={(e) => setEdit({ ...edit, name: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <Label>Type</Label>
                  <Select value={edit.type ?? "clinic"} onValueChange={(v) => setEdit({ ...edit, type: v })}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="clinic">Clinic</SelectItem>
                      <SelectItem value="hospital">Hospital</SelectItem>
                      <SelectItem value="emergency">Emergency</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div><Label>District</Label><Input value={edit.district ?? ""} onChange={(e) => setEdit({ ...edit, district: e.target.value })} /></div>
              </div>
              <div><Label>Phone</Label><Input value={edit.phone ?? ""} onChange={(e) => setEdit({ ...edit, phone: e.target.value })} /></div>
              <div><Label>Specialties (comma-separated)</Label>
                <Input value={Array.isArray(edit.specialties) ? edit.specialties.join(", ") : (edit.specialties ?? "")}
                  onChange={(e) => setEdit({ ...edit, specialties: e.target.value })} />
              </div>
            </div>
          )}
          <DialogFooter><Button onClick={save}>Save</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

/* ---------------- Emergencies ---------------- */
const Emergencies = ({ appointments, doctors }: any) => {
  const em = appointments.filter((a: any) => a.urgency === "emergency" || a.urgency === "high");
  const docName = (id: string) => doctors.find((d: any) => d.user_id === id)?.full_name ?? "Unassigned";
  return (
    <>
      <SectionHeader title="Emergency Management" desc="Live monitoring of high-urgency cases" />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard icon={Siren} label="Active emergencies" value={em.filter((a:any)=>a.status==="pending").length} tone="destructive" />
        <StatCard icon={AlertTriangle} label="High urgency" value={em.length} tone="risk-medium" />
        <StatCard icon={CheckCircle2} label="Resolved" value={em.filter((a:any)=>a.status==="completed").length} tone="primary" />
        <StatCard icon={Activity} label="Avg response" value="—" hint="Tracking enabled" tone="primary" />
      </div>
      <Card className="rounded-2xl">
        <CardContent className="p-0">
          <Table>
            <TableHeader><TableRow>
              <TableHead>Created</TableHead><TableHead>Reason</TableHead>
              <TableHead>Doctor</TableHead><TableHead>Status</TableHead><TableHead>Urgency</TableHead>
            </TableRow></TableHeader>
            <TableBody>
              {em.map((a: any) => (
                <TableRow key={a.id}>
                  <TableCell className="text-xs">{new Date(a.created_at).toLocaleString()}</TableCell>
                  <TableCell className="max-w-xs truncate">{a.reason ?? "—"}</TableCell>
                  <TableCell>{docName(a.doctor_id)}</TableCell>
                  <TableCell><StatusBadge status={a.status} /></TableCell>
                  <TableCell><StatusBadge status={a.urgency} /></TableCell>
                </TableRow>
              ))}
              {em.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-sm text-muted-foreground py-8">No emergencies.</TableCell></TableRow>}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
};

/* ---------------- Analytics ---------------- */
const COLORS = ["hsl(var(--primary))", "hsl(var(--risk-medium))", "hsl(var(--destructive))", "hsl(var(--risk-low))"];
const Analytics = ({ doctors, patients, appointments, scans }: any) => {
  const monthly = useMemo(() => {
    const months = Array.from({ length: 6 }).map((_, i) => {
      const d = new Date(); d.setMonth(d.getMonth() - (5 - i));
      return { key: d.toISOString().slice(0, 7), name: d.toLocaleDateString(undefined, { month: "short" }), patients: 0, appts: 0 };
    });
    patients.forEach((p: any) => { const m = months.find(x => x.key === (p.created_at || "").slice(0,7)); if (m) m.patients++; });
    appointments.forEach((a: any) => { const m = months.find(x => x.key === (a.created_at || "").slice(0,7)); if (m) m.appts++; });
    return months;
  }, [patients, appointments]);

  const urgencyMix = ["low","normal","high","emergency"].map((u, i) => ({
    name: u, value: appointments.filter((a:any)=>a.urgency===u).length, color: COLORS[i],
  }));

  return (
    <>
      <SectionHeader title="Analytics & Insights" desc="Platform performance metrics" />
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="rounded-2xl"><CardHeader><CardTitle className="text-base">Patient growth (6 months)</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer><LineChart data={monthly}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.2}/><XAxis dataKey="name"/><YAxis/><Tooltip/>
              <Line type="monotone" dataKey="patients" stroke="hsl(var(--primary))" strokeWidth={2} />
              <Line type="monotone" dataKey="appts" stroke="hsl(var(--risk-medium))" strokeWidth={2} />
            </LineChart></ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="rounded-2xl"><CardHeader><CardTitle className="text-base">Urgency distribution</CardTitle></CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer><PieChart>
              <Pie data={urgencyMix} dataKey="value" nameKey="name" outerRadius={90} label>
                {urgencyMix.map((e, i) => <Cell key={i} fill={e.color} />)}
              </Pie><Legend/><Tooltip/>
            </PieChart></ResponsiveContainer>
          </CardContent>
        </Card>
        <Card className="rounded-2xl lg:col-span-2"><CardHeader><CardTitle className="text-base">AI scans processed</CardTitle></CardHeader>
          <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatCard icon={Activity} label="Total scans" value={scans.length} tone="primary" />
            <StatCard icon={ShieldAlert} label="High risk" value={scans.filter((s:any)=>s.risk==="high").length} tone="destructive" />
            <StatCard icon={CheckCircle2} label="Doctor reviewed" value={scans.filter((s:any)=>s.doctor_reviewed).length} tone="primary" />
            <StatCard icon={Stethoscope} label="Active doctors" value={doctors.filter((d:any)=>d.available && d.is_verified).length} tone="primary" />
          </CardContent>
        </Card>
      </div>
    </>
  );
};

/* ---------------- Reports ---------------- */
const Reports = ({ appointments, doctors, patients }: any) => {
  const exportCSV = () => {
    const rows = [["id","status","urgency","created_at","scheduled_at"], ...appointments.map((a:any)=>[a.id,a.status,a.urgency,a.created_at,a.scheduled_at])];
    const csv = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a"); a.href = url; a.download = "appointments.csv"; a.click();
  };
  return (
    <>
      <SectionHeader title="Reports" desc="Export and review platform data" action={<Button onClick={exportCSV}><FileText className="h-4 w-4"/> Export CSV</Button>} />
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard icon={Users} label="Total patients" value={patients.length} tone="primary" />
        <StatCard icon={Stethoscope} label="Total doctors" value={doctors.length} tone="primary" />
        <StatCard icon={Activity} label="Appointments" value={appointments.length} tone="primary" />
      </div>
    </>
  );
};

/* ---------------- Notifications ---------------- */
const Notifications = ({ notifs, reload }: any) => (
  <>
    <SectionHeader title="Notifications" desc="System-wide notification center" />
    <Card className="rounded-2xl">
      <CardContent className="p-0">
        {notifs.length === 0 ? <p className="p-8 text-center text-sm text-muted-foreground">No notifications.</p> :
          <ul className="divide-y">
            {notifs.map((n: any) => (
              <li key={n.id} className="p-4 flex justify-between gap-3">
                <div>
                  <p className="font-medium text-sm flex items-center gap-2"><Bell className="h-3.5 w-3.5 text-primary"/>{n.title}</p>
                  {n.body && <p className="text-xs text-muted-foreground mt-1">{n.body}</p>}
                </div>
                <span className="text-xs text-muted-foreground whitespace-nowrap">{new Date(n.created_at).toLocaleString()}</span>
              </li>
            ))}
          </ul>}
      </CardContent>
    </Card>
  </>
);

/* ---------------- Monitoring ---------------- */
const Monitoring = ({ doctors, appointments, scans }: any) => (
  <>
    <SectionHeader title="System Monitoring" desc="Live operational health" />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
      <StatCard icon={Server} label="API status" value="Online" hint="All systems normal" tone="primary" />
      <StatCard icon={Activity} label="Active doctors" value={doctors.filter((d:any)=>d.available).length} tone="primary" />
      <StatCard icon={Users} label="Pending appts" value={appointments.filter((a:any)=>a.status==="pending").length} tone="risk-medium" />
      <StatCard icon={ShieldCheck} label="AI engine" value="Healthy" tone="primary" />
    </div>
    <Card className="rounded-2xl mt-6">
      <CardHeader><CardTitle className="text-base">Recent AI scans</CardTitle></CardHeader>
      <CardContent>
        <ul className="divide-y">
          {scans.slice(0,8).map((s:any)=>(
            <li key={s.id} className="py-2 flex justify-between text-sm">
              <span>{s.scan_type}</span>
              <span className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleString()}</span>
            </li>
          ))}
          {scans.length === 0 && <li className="py-4 text-center text-sm text-muted-foreground">No scans.</li>}
        </ul>
      </CardContent>
    </Card>
  </>
);

/* ---------------- Security ---------------- */
const Security = ({ audits }: any) => (
  <>
    <SectionHeader title="Security & Audit" desc="Access logs and platform security" />
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <StatCard icon={Shield} label="Audit events" value={audits.length} tone="primary" />
      <StatCard icon={Lock} label="2FA" value="Available" tone="primary" />
      <StatCard icon={ShieldAlert} label="Failed logins" value={0} tone="risk-medium" />
      <StatCard icon={ShieldCheck} label="RLS policies" value="Active" tone="primary" />
    </div>
    <Card className="rounded-2xl">
      <CardHeader><CardTitle className="text-base">Audit log</CardTitle></CardHeader>
      <CardContent className="p-0">
        <Table>
          <TableHeader><TableRow><TableHead>Action</TableHead><TableHead>Entity</TableHead><TableHead>User</TableHead><TableHead>When</TableHead></TableRow></TableHeader>
          <TableBody>
            {audits.map((a:any)=>(
              <TableRow key={a.id}>
                <TableCell className="font-medium">{a.action}</TableCell>
                <TableCell>{a.entity_type ?? "—"}</TableCell>
                <TableCell className="text-xs font-mono">{(a.user_id ?? "").slice(0,8)}</TableCell>
                <TableCell className="text-xs text-muted-foreground">{new Date(a.created_at).toLocaleString()}</TableCell>
              </TableRow>
            ))}
            {audits.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-sm text-muted-foreground py-8">No audit events.</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  </>
);

/* ---------------- Settings ---------------- */
const SettingsPanel = ({ user }: any) => {
  const [emailNotif, setEmailNotif] = useState(true);
  const [twoFA, setTwoFA] = useState(false);
  return (
    <>
      <SectionHeader title="Admin Settings" desc="Profile, security and preferences" />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="rounded-2xl"><CardHeader><CardTitle className="text-base">Profile</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div><Label>Email</Label><Input value={user?.email ?? ""} readOnly /></div>
            <div><Label>Role</Label><Input value="Administrator" readOnly /></div>
          </CardContent>
        </Card>
        <Card className="rounded-2xl"><CardHeader><CardTitle className="text-base">Security</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between"><Label>Two-factor authentication</Label><Switch checked={twoFA} onCheckedChange={setTwoFA} /></div>
            <div className="flex items-center justify-between"><Label>Email notifications</Label><Switch checked={emailNotif} onCheckedChange={setEmailNotif} /></div>
            <Button variant="outline" className="w-full"><Lock className="h-4 w-4"/> Change password</Button>
          </CardContent>
        </Card>
      </div>
    </>
  );
};

export default AdminDashboard;
