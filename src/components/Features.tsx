import { Languages, ScanLine, ShieldCheck, Stethoscope, Zap } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const items = [
  { icon: ScanLine, key: "skin" },
  { icon: Stethoscope, key: "doctor" },
  { icon: ShieldCheck, key: "secure" },
  { icon: Languages, key: "bilingual" },
  { icon: Zap, key: "fast" },
];

export const Features = () => {
  const { t } = useI18n();
  return (
    <section className="container py-20 lg:py-28">
      <div className="max-w-2xl mx-auto text-center">
        <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
          {t("features.title")}
        </h2>
        <p className="mt-4 text-muted-foreground text-lg">{t("features.subtitle")}</p>
      </div>

      <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {items.map(({ icon: Icon, key }, i) => (
          <div
            key={key}
            className="group relative rounded-2xl border border-border bg-card-gradient p-6 shadow-card transition-smooth hover:-translate-y-1 hover:shadow-elegant animate-fade-up"
            style={{ animationDelay: `${i * 80}ms` }}
          >
            <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary group-hover:bg-hero-gradient group-hover:text-primary-foreground transition-smooth">
              <Icon className="h-5 w-5" />
            </div>
            <h3 className="mt-5 font-display text-lg font-bold">{t(`feature.${key}.title`)}</h3>
            <p className="mt-1.5 text-sm text-muted-foreground leading-relaxed">{t(`feature.${key}.desc`)}</p>
          </div>
        ))}
      </div>
    </section>
  );
};
