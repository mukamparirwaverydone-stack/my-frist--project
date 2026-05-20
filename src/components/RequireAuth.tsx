import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import { Loader2 } from "lucide-react";

export const RequireAuth = ({
  children,
  requireDoctor = false,
  requireAdmin = false,
}: {
  children: ReactNode;
  requireDoctor?: boolean;
  requireAdmin?: boolean;
}) => {
  const { user, loading, isDoctor, isAdmin, doctorVerified } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  if (requireAdmin && !isAdmin) return <Navigate to="/doctor-access" replace />;
  if (requireDoctor && !isDoctor) return <Navigate to="/doctor-access" replace />;
  // Verified doctors only — admins bypass verification
  if (requireDoctor && !isAdmin && !doctorVerified) return <Navigate to="/doctor-access" replace />;
  return <>{children}</>;
};
