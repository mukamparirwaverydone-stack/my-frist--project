import { AlertTriangle, CheckCircle2, FileDown, FlaskConical, Lightbulb, ListChecks, Pill, Stethoscope, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ScanResult, Risk } from "@/lib/scan-types";
import { useI18n } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { HospitalRecommendations } from "@/components/HospitalRecommendations";
import { generateScanReport } from "@/lib/pdf-report";
import { useAuth } from "@/lib/auth";

const riskStyles: Record<Risk, { ring: string; bg: string; text: string; chip: string; Icon: typeof CheckCircle2 }> = {
  low: {
    ring: "border-risk-low/40",
    bg: "bg-risk-low-bg",
    text: "text-risk-low",
    chip: "bg-risk-low text-white",
    Icon: CheckCircle2,
  },
  medium: {
    ring: "border-risk-medium/40",
    bg: "bg-risk-medium-bg",
    text: "text-risk-medium",
    chip: "bg-risk-medium text-white",
    Icon: TriangleAlert,
  },
  high: {
    ring: "border-risk-high/40",
    bg: "bg-risk-high-bg",
    text: "text-risk-high",
    chip: "bg-risk-high text-white",
    Icon: AlertTriangle,
  },
};

interface Props {
  image: string;
  result: ScanResult;
  onNew: () => void;
  scanId?: string | null;
  scanType?: string;
  symptoms?: string;
}

export const ScanResultView = ({ image, result, onNew, scanId, scanType = "skin", symptoms }: Props) => {
  const { t } = useI18n();
  const { user } = useAuth();
  const style = riskStyles[result.risk];
  const Icon = style.Icon;
  const top = result.possibleConditions[0];

  const downloadPdf = () =>
    generateScanReport({
      patientEmail: user?.email,
      scanType,
      symptoms,
      result,
    });

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Risk Banner */}
      <div className={cn("rounded-2xl border-2 p-5 flex items-start gap-4", style.ring, style.bg)}>
        <div className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-xl", style.chip)}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={cn("text-xs font-bold uppercase tracking-widest", style.text)}>
              {t("result.risk")}: {t(`result.risk.${result.risk}`)}
            </span>
          </div>
          <p className={cn("mt-1 text-base font-semibold", style.text)}>
            {t(`result.banner.${result.risk}`)}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button variant="outline" size="sm" onClick={downloadPdf}>
            <FileDown className="h-4 w-4" /> PDF Report
          </Button>
          <Button variant="outline" size="sm" onClick={onNew}>
            {t("result.new")}
          </Button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr,1.2fr] gap-5">
        {/* Image */}
        <div className="rounded-2xl border border-border bg-card overflow-hidden shadow-card">
          <img src={image} alt="Analyzed" className="w-full aspect-square object-cover" />
          {!result.imageQuality.usable && (
            <div className="p-3 text-xs bg-risk-medium-bg text-risk-medium border-t border-risk-medium/30">
              <strong>Image quality:</strong> {result.imageQuality.notes}
            </div>
          )}
        </div>

        {/* Top condition */}
        <div className="rounded-2xl border border-border bg-card-gradient p-6 shadow-card">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {t("result.condition")}
          </h3>
          {top && (
            <>
              <p className="mt-2 font-display text-2xl font-bold">{top.name}</p>
              <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{top.rationale}</p>

              <div className="mt-5">
                <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                  <span>{t("result.confidence")}</span>
                  <span className="text-primary">{Math.round(top.confidence)}%</span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden">
                  <div
                    className="h-full rounded-full bg-hero-gradient transition-all"
                    style={{ width: `${Math.max(5, Math.min(100, top.confidence))}%` }}
                  />
                </div>
              </div>
            </>
          )}

          {result.possibleConditions.length > 1 && (
            <div className="mt-6">
              <h4 className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">
                {t("result.alternatives")}
              </h4>
              <ul className="space-y-1.5">
                {result.possibleConditions.slice(1).map((c) => (
                  <li key={c.name} className="flex items-center justify-between text-sm border border-border rounded-lg px-3 py-2 bg-background">
                    <span className="font-medium">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{Math.round(c.confidence)}%</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        <Card icon={ListChecks} title={t("result.findings")} items={result.findings} accent="primary" />
        <Card icon={Lightbulb} title={t("result.next")} items={result.nextSteps} accent="primary" />
        <Card icon={CheckCircle2} title={t("result.prevention")} items={result.preventionTips} accent="low" />
        <Card icon={AlertTriangle} title={t("result.urgent")} items={result.urgentSigns} accent="high" />
      </div>

      <HospitalRecommendations risk={result.risk} scanId={scanId} />

      {/* Doctor guidance */}
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="grid h-9 w-9 place-items-center rounded-lg bg-hero-gradient text-primary-foreground shadow-glow">
            <Stethoscope className="h-4 w-4" />
          </div>
          <h3 className="font-display text-lg font-bold">Clinician guidance</h3>
        </div>
        <div className="grid md:grid-cols-2 gap-5">
          <MiniList icon={ListChecks} title="Differential" items={result.doctorGuidance.differential} />
          <MiniList icon={FlaskConical} title="Investigations" items={result.doctorGuidance.investigations} />
          <MiniList icon={Pill} title="Doctor may consider" items={result.doctorGuidance.medicationClasses} />
          <div className="rounded-xl bg-card border border-border p-4">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Stethoscope className="h-4 w-4 text-primary" />
              Referral
            </div>
            <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{result.doctorGuidance.referral}</p>
          </div>
        </div>
        <p className="mt-5 text-[11px] text-muted-foreground italic">
          Medication categories shown are educational only — never auto-prescribed. Final decisions rest with the treating clinician.
        </p>
      </div>
    </div>
  );
};

const Card = ({
  icon: Icon,
  title,
  items,
  accent,
}: {
  icon: typeof CheckCircle2;
  title: string;
  items: string[];
  accent: "primary" | "low" | "high";
}) => {
  const accentClass =
    accent === "low"
      ? "bg-risk-low/15 text-risk-low"
      : accent === "high"
      ? "bg-risk-high/15 text-risk-high"
      : "bg-primary/10 text-primary";
  return (
    <div className="rounded-2xl border border-border bg-card p-5 shadow-card">
      <div className="flex items-center gap-2 mb-3">
        <div className={cn("grid h-8 w-8 place-items-center rounded-lg", accentClass)}>
          <Icon className="h-4 w-4" />
        </div>
        <h4 className="font-semibold">{title}</h4>
      </div>
      {items.length === 0 ? (
        <p className="text-sm text-muted-foreground">—</p>
      ) : (
        <ul className="space-y-1.5 text-sm text-muted-foreground">
          {items.map((it, i) => (
            <li key={i} className="flex gap-2 leading-relaxed">
              <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-primary" />
              <span>{it}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const MiniList = ({ icon: Icon, title, items }: { icon: typeof CheckCircle2; title: string; items: string[] }) => (
  <div className="rounded-xl bg-card border border-border p-4">
    <div className="flex items-center gap-2 text-sm font-semibold">
      <Icon className="h-4 w-4 text-primary" />
      {title}
    </div>
    <ul className="mt-2 space-y-1 text-sm text-muted-foreground">
      {items.length === 0 ? <li>—</li> : items.map((it, i) => <li key={i}>• {it}</li>)}
    </ul>
  </div>
);
