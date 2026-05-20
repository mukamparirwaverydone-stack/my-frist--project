import { Hero } from "@/components/Hero";
import { Features } from "@/components/Features";
import { Navbar } from "@/components/Navbar";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowRight, Stethoscope, History, MessagesSquare, GraduationCap } from "lucide-react";
import { useI18n } from "@/lib/i18n";

const Index = () => {
  const { t } = useI18n();
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main>
        <Hero />
        <Features />

        {/* Quick paths */}
        <section className="container pb-20">
          <div className="grid md:grid-cols-2 gap-5">
            <QuickCard
              to="/scan"
              icon={Stethoscope}
              title={t("nav.scan")}
              desc="Upload a photo or use your camera for instant AI screening."
              cta={t("hero.cta.scan")}
            />
            <QuickCard
              to="/doctor"
              icon={History}
              title={t("nav.doctor")}
              desc="Differential diagnosis, investigations and treatment guidance."
              cta="Open dashboard"
              dark
            />
            <QuickCard to="/chat" icon={MessagesSquare} title={t("nav.chat")} desc="Ask health questions in English or Kinyarwanda." cta="Open chat" />
            <QuickCard to="/education" icon={GraduationCap} title={t("nav.education")} desc="Learn ABCDE for skin cancer, wound care, and prevention." cta="Browse topics" />
          </div>
        </section>

        <footer className="border-t border-border bg-card/50">
          <div className="container py-10 text-center text-xs text-muted-foreground">
            <p className="font-semibold text-foreground">MediRoute AI</p>
            <p className="mt-2 max-w-xl mx-auto">{t("hero.disclaimer")}</p>
          </div>
        </footer>
      </main>
    </div>
  );
};

const QuickCard = ({
  to,
  icon: Icon,
  title,
  desc,
  cta,
  dark,
}: {
  to: string;
  icon: typeof Stethoscope;
  title: string;
  desc: string;
  cta: string;
  dark?: boolean;
}) => (
  <Link
    to={to}
    className={`group rounded-2xl border p-7 transition-smooth hover:-translate-y-1 ${
      dark
        ? "bg-hero-gradient text-primary-foreground border-transparent shadow-elegant hover:shadow-glow"
        : "bg-card border-border shadow-card hover:shadow-elegant"
    }`}
  >
    <div className={`grid h-11 w-11 place-items-center rounded-xl ${dark ? "bg-white/15" : "bg-primary/10 text-primary"}`}>
      <Icon className="h-5 w-5" />
    </div>
    <h3 className="mt-5 font-display text-xl font-bold">{title}</h3>
    <p className={`mt-1.5 text-sm ${dark ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{desc}</p>
    <span className={`mt-5 inline-flex items-center gap-1.5 text-sm font-semibold ${dark ? "text-primary-foreground" : "text-primary"} group-hover:gap-2.5 transition-all`}>
      {cta} <ArrowRight className="h-4 w-4" />
    </span>
  </Link>
);

export default Index;
