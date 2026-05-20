import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { Activity, Loader2, Mail, Lock, User as UserIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";

const emailSchema = z.string().trim().email().max(255);
const passwordSchema = z.string().min(6).max(72);
const nameSchema = z.string().trim().min(1).max(80);

type Mode = "signin" | "signup";
type Role = "patient" | "doctor";

const AuthPage = ({ mode: initialMode, role = "patient" }: { mode: Mode; role?: Role }) => {
  const { t } = useI18n();
  const { user, dashboardPath, isDoctor } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<Mode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      // Doctor login flow → if no doctor profile yet, send to register page
      if (role === "doctor" && !isDoctor) {
        navigate("/doctor-register", { replace: true });
        return;
      }
      const from = (location.state as any)?.from || dashboardPath;
      navigate(from, { replace: true });
    }
  }, [user, navigate, location, dashboardPath, role, isDoctor]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const emailV = emailSchema.safeParse(email);
    const passV = passwordSchema.safeParse(password);
    if (!emailV.success) return toast.error("Invalid email");
    if (!passV.success) return toast.error("Password must be 6–72 characters");

    setLoading(true);
    try {
      if (mode === "signup") {
        const nameV = nameSchema.safeParse(name);
        if (!nameV.success) {
          toast.error("Please enter your name");
          setLoading(false);
          return;
        }
        const { error } = await supabase.auth.signUp({
          email: emailV.data,
          password: passV.data,
          options: {
            emailRedirectTo: window.location.origin,
            data: { display_name: nameV.data },
          },
        });
        if (error) {
          if (error.message.toLowerCase().includes("registered")) {
            toast.error(t("auth.error.exists"));
          } else {
            toast.error(error.message);
          }
          return;
        }
        toast.success("Account created");
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: emailV.data,
          password: passV.data,
        });
        if (error) {
          toast.error(t("auth.error.invalid"));
          return;
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-12 lg:py-20">
        <div className="max-w-md mx-auto rounded-3xl border border-border bg-card-gradient p-8 shadow-card">
          <div className={`grid h-12 w-12 place-items-center rounded-2xl shadow-glow mb-5 ${role === "doctor" ? "bg-primary" : "bg-hero-gradient"}`}>
            <Activity className="h-6 w-6 text-primary-foreground" strokeWidth={2.5} />
          </div>
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">
            {role === "doctor" ? "Doctor portal" : "Patient portal"}
          </p>
          <h1 className="font-display text-3xl font-bold">
            {mode === "signin" ? t("auth.title") : t("auth.signup.title")}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {role === "doctor"
              ? mode === "signin"
                ? "Sign in with your verified doctor account."
                : "Create a doctor account, then submit your credentials for admin verification."
              : mode === "signin" ? t("auth.subtitle") : t("auth.signup.subtitle")}
          </p>

          <form onSubmit={submit} className="mt-7 space-y-4">
            {mode === "signup" && (
              <div>
                <Label htmlFor="name">{t("auth.name")}</Label>
                <div className="relative mt-1.5">
                  <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="pl-9"
                    autoComplete="name"
                    required
                  />
                </div>
              </div>
            )}
            <div>
              <Label htmlFor="email">{t("auth.email")}</Label>
              <div className="relative mt-1.5">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9"
                  autoComplete="email"
                  required
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between">
                <Label htmlFor="password">{t("auth.password")}</Label>
                {mode === "signin" && (
                  <Link to="/forgot-password" className="text-xs text-primary hover:underline">
                    {t("auth.forgot")}
                  </Link>
                )}
              </div>
              <div className="relative mt-1.5">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  required
                />
              </div>
            </div>

            <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading}>
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "signin" ? t("auth.signin") : t("auth.signup")}
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? t("auth.no") : t("auth.have")}{" "}
            <button
              type="button"
              onClick={() => setMode(mode === "signin" ? "signup" : "signin")}
              className="text-primary font-semibold hover:underline"
            >
              {mode === "signin" ? t("auth.signup") : t("auth.signin")}
            </button>
          </p>
          <div className="mt-3 text-center text-xs text-muted-foreground border-t border-border pt-3">
            {role === "doctor" ? (
              <>Patient instead?{" "}
                <Link to="/login" className="text-primary font-semibold hover:underline">Patient login</Link>
              </>
            ) : (
              <>Are you a doctor?{" "}
                <Link to="/login/doctor" className="text-primary font-semibold hover:underline">Doctor login</Link>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default AuthPage;
