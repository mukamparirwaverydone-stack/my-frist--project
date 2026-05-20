import { useState } from "react";
import { Link } from "react-router-dom";
import { Navbar } from "@/components/Navbar";
import { ScanForm } from "@/components/ScanForm";
import { ScanResultView } from "@/components/ScanResultView";
import { useI18n } from "@/lib/i18n";
import { ScanResult, ScanType } from "@/lib/scan-types";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const ScanPage = () => {
  const { t, lang } = useI18n();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const [scanId, setScanId] = useState<string | null>(null);
  const [scanType, setScanType] = useState<ScanType>("skin");
  const [symptoms, setSymptoms] = useState<string>("");

  const persistScan = async (
    imageBase64: string,
    scanType: ScanType,
    symptoms: string,
    aiResult: ScanResult
  ) => {
    if (!user) return;
    try {
      // upload image to private bucket under userId/...
      let imageUrl: string | null = null;
      const blob = await (await fetch(imageBase64)).blob();
      const path = `${user.id}/${Date.now()}-${scanType}.jpg`;
      const { error: upErr } = await supabase.storage
        .from("scan-images")
        .upload(path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
      if (!upErr) {
        const { data: signed } = await supabase.storage
          .from("scan-images")
          .createSignedUrl(path, 60 * 60 * 24 * 365);
        imageUrl = signed?.signedUrl ?? null;
      }
      const { data: row } = await supabase.from("scans").insert({
        user_id: user.id,
        scan_type: scanType,
        image_url: imageUrl,
        symptoms: symptoms || null,
        ai_result: aiResult as any,
        risk: aiResult.risk,
      }).select().single();
      if (row?.id) setScanId(row.id);
      toast.success(t("scan.saved"));
    } catch (e) {
      console.error("save scan failed", e);
    }
  };

  const analyze = async ({
    imageBase64,
    scanType,
    symptoms,
  }: {
    imageBase64: string;
    scanType: ScanType;
    symptoms: string;
  }) => {
    setLoading(true);
    setImage(imageBase64);
    setScanType(scanType);
    setSymptoms(symptoms);
    setScanId(null);
    try {
      const { data, error } = await supabase.functions.invoke("scan-analyze", {
        body: { imageBase64, scanType, symptoms, language: lang },
      });
      if (error) {
        const msg = (error as any)?.context?.error || error.message || t("result.error");
        toast.error(msg);
        return;
      }
      if (!data?.result) {
        toast.error(t("result.error"));
        return;
      }
      const ai = data.result as ScanResult;
      setResult(ai);
      window.scrollTo({ top: 200, behavior: "smooth" });
      // fire-and-forget save
      persistScan(imageBase64, scanType, symptoms, ai);
    } catch (e) {
      console.error(e);
      toast.error(t("result.error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-soft-gradient">
      <Navbar />
      <main className="container py-10 lg:py-14">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">{t("scan.title")}</h1>
          <p className="mt-2 text-muted-foreground">{t("scan.subtitle")}</p>
          {!user && (
            <p className="mt-3 text-sm text-muted-foreground">
              {t("scan.signin.toview")}{" "}
              <Link to="/login" className="text-primary font-medium hover:underline">
                {t("auth.signin")}
              </Link>
            </p>
          )}
        </div>

        <div className="mt-8 grid gap-8">
          <ScanForm onAnalyze={analyze} loading={loading} />

          {result && image && (
            <ScanResultView
              image={image}
              result={result}
              scanId={scanId}
              scanType={scanType}
              symptoms={symptoms}
              onNew={() => {
                setResult(null);
                setImage(null);
                setScanId(null);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default ScanPage;
