import { Navigate } from "react-router-dom";
import { useAuth } from "@/lib/auth";
import Appointments from "./Appointments";

const PatientDashboard = () => {
  const { primaryRole, dashboardPath } = useAuth();
  if (primaryRole !== "patient") return <Navigate to={dashboardPath} replace />;
  return <Appointments />;
};

export default PatientDashboard;
