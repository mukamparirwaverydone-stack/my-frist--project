import { BookOpen, Heart, Shield, AlertTriangle, Droplets, Eye } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { useI18n } from "@/lib/i18n";

const TOPICS = [
  {
    icon: AlertTriangle,
    title: "Skin cancer ABCDE rule",
    body: "Asymmetry, Border irregularity, Color variation, Diameter > 6 mm, Evolving over time. Any new or changing mole that meets these criteria deserves a dermatology consult.",
  },
  {
    icon: Shield,
    title: "When to see a doctor urgently",
    body: "Rapidly spreading rash with fever, deep wounds with pus, sudden vision changes, severe facial swelling, or any uncontrolled bleeding. Don't wait.",
  },
  {
    icon: Droplets,
    title: "Wound care basics",
    body: "Clean with running water, apply gentle pressure to stop bleeding, cover with a clean dressing, change daily, and watch for redness, warmth or pus around the wound.",
  },
  {
    icon: Heart,
    title: "Common skin conditions",
    body: "Eczema (itchy dry patches), psoriasis (silvery plaques), tinea/ringworm (circular scaly patches), and contact dermatitis (reaction to a substance) all need different treatments.",
  },
  {
    icon: Eye,
    title: "Eye redness — when to worry",
    body: "Most red eyes are mild irritation or conjunctivitis. See a clinician urgently if you have severe pain, vision loss, light sensitivity, or trauma.",
  },
  {
    icon: BookOpen,
    title: "Prevention tips",
    body: "Use sunscreen daily, wash hands often, keep wounds clean, avoid sharing towels, stay hydrated, and don't ignore changing skin lesions.",
  },
];

const Education = () => {
  const { t } = useI18n();
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="container py-12 lg:py-16">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold">{t("education.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("education.subtitle")}</p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {TOPICS.map((topic) => (
            <article
              key={topic.title}
              className="rounded-2xl border border-border bg-card-gradient p-6 shadow-soft hover:shadow-card transition-smooth"
            >
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <topic.icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 font-display text-lg font-bold">{topic.title}</h2>
              <p className="mt-2 text-sm text-muted-foreground leading-relaxed">{topic.body}</p>
            </article>
          ))}
        </div>
      </main>
    </div>
  );
};

export default Education;
