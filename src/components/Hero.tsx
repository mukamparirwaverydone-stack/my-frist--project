import { Link } from "react-router-dom";
import { ArrowRight, Camera, ShieldCheck, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n";
import heroImage from "@/assets/hero-medical.jpg";

export const Hero = () => {
  const { t } = useI18n();

  return (
    <section className="relative overflow-hidden bg-soft-gradient">
      <div className="absolute inset-0 bg-mesh opacity-70" aria-hidden />
      <div className="container relative grid lg:grid-cols-2 gap-12 lg:gap-8 py-20 lg:py-28 items-center">
        <div className="max-w-2xl animate-fade-up">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3.5 py-1.5 text-xs font-semibold text-primary backdrop-blur">
            <Sparkles className="h-3.5 w-3.5" />
            {t("hero.badge")}
          </div>

          <h1 className="mt-6 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold leading-[1.05] tracking-tighter text-balance">
            {t("hero.title").split(" ").slice(0, -2).join(" ")}{" "}
            <span className="bg-hero-gradient bg-clip-text text-transparent">
              {t("hero.title").split(" ").slice(-2).join(" ")}
            </span>
          </h1>

          <p className="mt-6 text-lg text-muted-foreground leading-relaxed text-balance">
            {t("hero.subtitle")}
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Button variant="hero" size="xl" asChild>
              <Link to="/scan">
                {t("hero.cta.scan")}
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
            <Button variant="soft" size="xl" asChild>
              <Link to="/scan?mode=camera">
                <Camera className="h-4 w-4" />
                {t("hero.cta.camera")}
              </Link>
            </Button>
          </div>

          <div className="mt-8 flex items-start gap-2 rounded-xl border border-border/60 bg-card/60 p-3.5 text-xs text-muted-foreground backdrop-blur">
            <ShieldCheck className="h-4 w-4 mt-0.5 text-primary shrink-0" />
            <span className="leading-relaxed">{t("hero.disclaimer")}</span>
          </div>
        </div>

        <div className="relative animate-fade-in">
          <div className="absolute -inset-8 bg-hero-gradient opacity-20 blur-3xl rounded-full" aria-hidden />
          <div className="relative animate-float">
            <img
              src={heroImage}
              alt="Medical AI screening dashboard preview"
              width={1280}
              height={960}
              className="relative w-full rounded-2xl shadow-elegant border border-border/60"
            />
          </div>
          {/* Floating result chip */}
          <div className="absolute -bottom-4 -left-4 lg:-left-8 rounded-2xl bg-card shadow-card border border-border p-4 w-56 animate-fade-up" style={{ animationDelay: "0.3s" }}>
            <div className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-risk-low animate-pulse-soft" />
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Risk: Low</span>
            </div>
            <p className="mt-2 text-sm font-semibold">No major dangerous signs detected</p>
            <div className="mt-3 h-1.5 w-full rounded-full bg-muted overflow-hidden">
              <div className="h-full w-[78%] rounded-full bg-hero-gradient" />
            </div>
            <p className="mt-1.5 text-[10px] text-muted-foreground">Confidence 78%</p>
          </div>
        </div>
      </div>
    </section>
  );
};
