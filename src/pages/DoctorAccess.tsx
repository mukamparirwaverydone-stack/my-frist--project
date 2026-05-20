import { Link } from "react-router-dom";
import { ShieldAlert, Stethoscope } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";

const DoctorAccess = () => {
  const { t } = useI18n();
  const { isDoctor, doctorVerified, user } = useAuth();
  const pending = user && isDoctor && !doctorVerified;

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-20">
        <div className="max-w-lg mx-auto text-center rounded-3xl border border-border bg-card-gradient p-10 shadow-card">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-risk-medium/15 text-risk-medium">
            {pending ? <Stethoscope className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7" />}
          </div>
          <h1 className="mt-5 font-display text-2xl font-bold">
            {pending ? "Awaiting admin approval" : t("doctor.access.denied")}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {pending
              ? "Your doctor profile has been submitted. An administrator must verify your credentials before you can access the doctor dashboard."
              : t("doctor.access.requestrole")}
          </p>
          <div className="mt-6 flex justify-center gap-2 flex-wrap">
            <Button variant="outline" asChild>
              <Link to="/">Go home</Link>
            </Button>
            {!pending && (
              <Button variant="hero" asChild>
                <Link to="/doctor-register">Register as doctor</Link>
              </Button>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};

export default DoctorAccess;
