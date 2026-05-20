import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/lib/i18n";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { z } from "zod";

const emailSchema = z.string().trim().email().max(255);

const ForgotPassword = () => {
  const { t } = useI18n();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = emailSchema.safeParse(email);
    if (!v.success) return toast.error("Invalid email");
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(v.data, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setSent(true);
    toast.success(t("auth.reset.sent"));
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-12 lg:py-20">
        <div className="max-w-md mx-auto rounded-3xl border border-border bg-card-gradient p-8 shadow-card">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            {t("auth.signin")}
          </Link>
          <h1 className="mt-4 font-display text-3xl font-bold">{t("auth.reset.title")}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{t("auth.reset.subtitle")}</p>

          {sent ? (
            <div className="mt-6 rounded-xl border border-risk-low/30 bg-risk-low-bg p-4 text-sm">
              {t("auth.reset.sent")}
            </div>
          ) : (
            <form onSubmit={submit} className="mt-7 space-y-4">
              <div>
                <Label htmlFor="email">{t("auth.email")}</Label>
                <div className="relative mt-1.5">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" required />
                </div>
              </div>
              <Button type="submit" variant="hero" size="lg" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                {t("auth.reset.send")}
              </Button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
};

export default ForgotPassword;
