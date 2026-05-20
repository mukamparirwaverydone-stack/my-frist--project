import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2, Stethoscope, ShieldCheck, ShieldAlert, Clock } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const DoctorRegister = () => {
  const { user, isDoctor, doctorVerified, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<any>(null);

  const [fullName, setFullName] = useState("");
  const [specialization, setSpecialization] = useState("");
  const [licenseNumber, setLicenseNumber] = useState("");
  const [bio, setBio] = useState("");
  const [hospitalId, setHospitalId] = useState<string>("");
  const [hospitals, setHospitals] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const [{ data: prof }, { data: hosps }] = await Promise.all([
        supabase.from("doctor_profiles").select("*").eq("user_id", user.id).maybeSingle(),
        supabase.from("hospitals").select("id,name").order("name"),
      ]);
      setHospitals((hosps ?? []) as any);
      if (prof) {
        setExisting(prof);
        setFullName(prof.full_name ?? "");
        setSpecialization(prof.specialization ?? "");
        setLicenseNumber((prof as any).license_number ?? "");
        setBio(prof.bio ?? "");
        setHospitalId(prof.hospital_id ?? "");
      } else {
        setFullName(user.user_metadata?.display_name ?? "");
      }
      setLoading(false);
    })();
  }, [user]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!fullName.trim() || !specialization.trim() || !licenseNumber.trim()) {
      toast.error("Name, specialty and license number are required");
      return;
    }
    setSaving(true);

    const payload: any = {
      user_id: user.id,
      full_name: fullName.trim(),
      specialization: specialization.trim(),
      license_number: licenseNumber.trim(),
      bio: bio.trim() || null,
      hospital_id: hospitalId || null,
      available: true,
    };

    let error;
    if (existing) {
      ({ error } = await supabase.from("doctor_profiles").update(payload).eq("id", existing.id));
    } else {
      ({ error } = await supabase.from("doctor_profiles").insert(payload));
      // Note: doctor role is granted by an admin on approval (RLS prevents self-grant).
    }

    if (error) { toast.error(error.message); setSaving(false); return; }
    toast.success("Submitted for admin approval");
    setSaving(false);
    navigate("/doctor-access", { replace: true });
  };

  if (!user) return <div className="min-h-screen grid place-items-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-12 max-w-2xl">
        <div className="rounded-3xl border border-border bg-card-gradient p-8 shadow-card">
          <div className="grid h-12 w-12 place-items-center rounded-2xl bg-primary/15 text-primary">
            <Stethoscope className="h-6 w-6" />
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">Doctor registration</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Submit your credentials for admin verification. Only verified doctors can access the doctor dashboard.
          </p>

          {existing && (
            <div className={`mt-5 rounded-xl border p-3 text-sm flex items-center gap-2 ${
              doctorVerified || isAdmin
                ? "border-risk-low/30 bg-risk-low/10 text-risk-low"
                : "border-risk-medium/30 bg-risk-medium/10 text-risk-medium"
            }`}>
              {doctorVerified || isAdmin ? <ShieldCheck className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
              {doctorVerified || isAdmin ? "Verified" : "Awaiting admin verification"}
            </div>
          )}

          {loading ? (
            <div className="grid place-items-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : (
            <form onSubmit={submit} className="mt-6 space-y-4">
              <div>
                <Label htmlFor="fn">Full name</Label>
                <Input id="fn" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="sp">Specialty</Label>
                <Input id="sp" placeholder="e.g. Dermatology" value={specialization} onChange={(e) => setSpecialization(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="ln">License number</Label>
                <Input id="ln" value={licenseNumber} onChange={(e) => setLicenseNumber(e.target.value)} required />
              </div>
              <div>
                <Label htmlFor="hosp">Hospital</Label>
                <select
                  id="hosp"
                  value={hospitalId}
                  onChange={(e) => setHospitalId(e.target.value)}
                  className="mt-1.5 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  <option value="">— Select hospital —</option>
                  {hospitals.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="bio">Bio (optional)</Label>
                <Textarea id="bio" rows={3} value={bio} onChange={(e) => setBio(e.target.value)} maxLength={1000} />
              </div>

              <Button type="submit" variant="hero" size="lg" className="w-full" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {existing ? "Update profile" : "Submit for approval"}
              </Button>

              {isDoctor && doctorVerified && (
                <Button type="button" variant="outline" className="w-full" asChild>
                  <Link to="/doctor-dashboard">Go to doctor dashboard</Link>
                </Button>
              )}
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default DoctorRegister;
