import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

export type AppRole = "admin" | "doctor" | "patient";

type AuthCtx = {
  user: User | null;
  session: Session | null;
  roles: AppRole[];
  loading: boolean;
  isDoctor: boolean;
  isAdmin: boolean;
  doctorVerified: boolean;
  primaryRole: AppRole;
  dashboardPath: string;
  signOut: () => Promise<void>;
};

const Ctx = createContext<AuthCtx | null>(null);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [doctorVerified, setDoctorVerified] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_event, sess) => {
      setSession(sess);
      setUser(sess?.user ?? null);
      if (sess?.user) {
        setTimeout(() => hydrate(sess.user.id), 0);
      } else {
        setRoles([]);
        setDoctorVerified(false);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setUser(data.session?.user ?? null);
      if (data.session?.user) hydrate(data.session.user.id);
      setLoading(false);
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  const hydrate = async (userId: string) => {
    const [{ data: roleRows }, { data: docProfile }] = await Promise.all([
      supabase.from("user_roles").select("role").eq("user_id", userId),
      supabase.from("doctor_profiles").select("is_verified").eq("user_id", userId).maybeSingle(),
    ]);
    setRoles((roleRows ?? []).map((r: any) => r.role as AppRole));
    setDoctorVerified(!!(docProfile as any)?.is_verified);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setRoles([]);
    setDoctorVerified(false);
  };

  const isAdmin = roles.includes("admin");
  const isDoctor = roles.includes("doctor") || isAdmin;
  const primaryRole: AppRole = isAdmin ? "admin" : roles.includes("doctor") ? "doctor" : "patient";
  const dashboardPath =
    isAdmin ? "/admin-dashboard"
    : roles.includes("doctor") ? "/doctor-dashboard"
    : "/patient-dashboard";

  const value: AuthCtx = {
    user,
    session,
    roles,
    loading,
    isDoctor,
    isAdmin,
    doctorVerified,
    primaryRole,
    dashboardPath,
    signOut,
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useAuth = () => {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used inside AuthProvider");
  return v;
};
