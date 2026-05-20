import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Activity, Calendar, ChevronRight, ImageIcon, Stethoscope } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useI18n } from "@/lib/i18n";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

type ScanRow = {
  id: string;
  scan_type: string;
  image_url: string | null;
  ai_result: any;
  risk: string | null;
  doctor_reviewed: boolean;
  created_at: string;
};

const FILTERS = ["all", "low", "medium", "high"] as const;
type Filter = (typeof FILTERS)[number];

const riskClasses = (r: string | null) => {
  if (r === "high") return "bg-risk-high/15 text-risk-high border-risk-high/30";
  if (r === "medium") return "bg-risk-medium/15 text-risk-medium border-risk-medium/30";
  if (r === "low") return "bg-risk-low/15 text-risk-low border-risk-low/30";
  return "bg-muted text-muted-foreground border-border";
};

const History = () => {
  const { t } = useI18n();
  const { user } = useAuth();
  const [scans, setScans] = useState<ScanRow[]>([]);
  const [filter, setFilter] = useState<Filter>("all");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    supabase
      .from("scans")
      .select("id, scan_type, image_url, ai_result, risk, doctor_reviewed, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .then(({ data }) => {
        setScans((data ?? []) as ScanRow[]);
        setLoading(false);
      });
  }, [user]);

  const filtered = scans.filter((s) => filter === "all" || s.risk === filter);

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-10 lg:py-14">
        <div className="flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold">{t("history.title")}</h1>
            <p className="mt-2 text-muted-foreground">{t("history.subtitle")}</p>
          </div>
          <Button variant="hero" asChild>
            <Link to="/scan">
              <Activity className="h-4 w-4" />
              {t("nav.scan")}
            </Link>
          </Button>
        </div>

        <div className="mt-6 flex gap-2 flex-wrap">
          {FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-4 py-2 rounded-full text-sm font-medium border transition-smooth",
                filter === f
                  ? "bg-primary text-primary-foreground border-primary"
                  : "bg-card text-muted-foreground border-border hover:bg-muted"
              )}
            >
              {t(`history.filter.${f}`)}
            </button>
          ))}
        </div>

        <div className="mt-8 grid gap-4">
          {loading ? (
            <p className="text-muted-foreground">{t("common.loading")}</p>
          ) : filtered.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-border p-12 text-center">
              <ImageIcon className="mx-auto h-10 w-10 text-muted-foreground" />
              <p className="mt-3 text-muted-foreground">{t("history.empty")}</p>
            </div>
          ) : (
            filtered.map((s) => {
              const top = s.ai_result?.possibleConditions?.[0];
              return (
                <div
                  key={s.id}
                  className="group flex gap-4 rounded-2xl border border-border bg-card p-4 hover:shadow-card transition-smooth"
                >
                  <div className="h-20 w-20 rounded-xl overflow-hidden bg-muted flex-shrink-0 grid place-items-center">
                    {s.image_url ? (
                      <img src={s.image_url} alt="scan" className="h-full w-full object-cover" />
                    ) : (
                      <ImageIcon className="h-6 w-6 text-muted-foreground" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="capitalize">{t(`scan.type.${s.scan_type}`)}</Badge>
                      {s.risk && (
                        <span className={cn("px-2 py-0.5 rounded-full text-xs font-semibold border capitalize", riskClasses(s.risk))}>
                          {t(`result.risk.${s.risk}`)}
                        </span>
                      )}
                      {s.doctor_reviewed ? (
                        <Badge className="bg-risk-low/15 text-risk-low border-risk-low/30">
                          <Stethoscope className="h-3 w-3 mr-1" /> {t("history.reviewed")}
                        </Badge>
                      ) : (
                        <Badge variant="outline">{t("history.pending")}</Badge>
                      )}
                    </div>
                    <p className="mt-1.5 font-semibold truncate">
                      {top?.name ?? "—"}
                    </p>
                    <p className="text-xs text-muted-foreground inline-flex items-center gap-1 mt-1">
                      <Calendar className="h-3 w-3" />
                      {new Date(s.created_at).toLocaleString()}
                    </p>
                  </div>
                  <ChevronRight className="self-center h-5 w-5 text-muted-foreground group-hover:text-primary transition-smooth" />
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
};

export default History;
