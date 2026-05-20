import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import { ThemeProvider } from "@/lib/theme";
import { AuthProvider } from "@/lib/auth";
import { RequireAuth } from "@/components/RequireAuth";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import ScanPage from "./pages/Scan.tsx";
import AuthPage from "./pages/Auth.tsx";
import ForgotPassword from "./pages/ForgotPassword.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import History from "./pages/History.tsx";
import Doctor from "./pages/Doctor.tsx";
import DoctorCases from "./pages/DoctorCases.tsx";
import DoctorAccess from "./pages/DoctorAccess.tsx";
import Education from "./pages/Education.tsx";
import Chat from "./pages/Chat.tsx";
import Book from "./pages/Book.tsx";
import Appointments from "./pages/Appointments.tsx";
import PatientDashboard from "./pages/PatientDashboard.tsx";
import DoctorDashboard from "./pages/DoctorDashboard.tsx";
import AdminDashboard from "./pages/AdminDashboard.tsx";
import DoctorRegister from "./pages/DoctorRegister.tsx";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider>
      <I18nProvider>
        <BrowserRouter>
          <AuthProvider>
            <TooltipProvider>
              <Toaster />
              <Sonner />
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/scan" element={<ScanPage />} />
                <Route path="/login" element={<AuthPage mode="signin" role="patient" />} />
                <Route path="/signup" element={<AuthPage mode="signup" role="patient" />} />
                <Route path="/login/doctor" element={<AuthPage mode="signin" role="doctor" />} />
                <Route path="/signup/doctor" element={<AuthPage mode="signup" role="doctor" />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/history" element={<RequireAuth><History /></RequireAuth>} />
                <Route path="/book" element={<RequireAuth><Book /></RequireAuth>} />
                <Route path="/appointments" element={<RequireAuth><Appointments /></RequireAuth>} />
                <Route path="/patient-dashboard" element={<RequireAuth><PatientDashboard /></RequireAuth>} />
                <Route path="/doctor-dashboard" element={<RequireAuth requireDoctor><DoctorDashboard /></RequireAuth>} />
                <Route path="/admin-dashboard" element={<RequireAuth requireAdmin><AdminDashboard /></RequireAuth>} />
                <Route path="/doctor-register" element={<RequireAuth><DoctorRegister /></RequireAuth>} />
                <Route path="/doctor-access" element={<DoctorAccess />} />
                <Route path="/doctor" element={<RequireAuth requireDoctor><Doctor /></RequireAuth>} />
                <Route path="/doctor/cases" element={<RequireAuth requireDoctor><DoctorCases /></RequireAuth>} />
                <Route path="/education" element={<Education />} />
                <Route path="/chat" element={<Chat />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </TooltipProvider>
          </AuthProvider>
        </BrowserRouter>
      </I18nProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
