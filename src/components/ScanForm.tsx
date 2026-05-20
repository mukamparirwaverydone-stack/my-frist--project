import { useRef, useState } from "react";
import { Camera, ImagePlus, Loader2, RefreshCw, Sparkles, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useI18n } from "@/lib/i18n";
import { ScanType } from "@/lib/scan-types";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const SCAN_TYPES: ScanType[] = ["skin", "face", "eye", "mouth", "wound", "nail"];

interface Props {
  onAnalyze: (params: { imageBase64: string; scanType: ScanType; symptoms: string }) => void;
  loading: boolean;
}

export const ScanForm = ({ onAnalyze, loading }: Props) => {
  const { t, lang } = useI18n();
  const [scanType, setScanType] = useState<ScanType>("skin");
  const [symptoms, setSymptoms] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOn, setCameraOn] = useState(false);

  const onFile = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Please select an image file");
      return;
    }
    if (file.size > 6 * 1024 * 1024) {
      toast.error("Image must be under 6 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result as string);
    reader.readAsDataURL(file);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 } },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraOn(true);
    } catch {
      toast.error("Could not access camera");
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOn(false);
  };

  const capture = () => {
    if (!videoRef.current) return;
    const v = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth;
    canvas.height = v.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(v, 0, 0);
    setImage(canvas.toDataURL("image/jpeg", 0.9));
    stopCamera();
  };

  const submit = () => {
    if (!image) {
      toast.error(lang === "rw" ? "Hitamo ifoto banza" : "Please add an image first");
      return;
    }
    onAnalyze({ imageBase64: image, scanType, symptoms });
  };

  return (
    <div className="rounded-3xl border border-border bg-card-gradient shadow-card p-5 sm:p-8">
      <Tabs defaultValue="upload" className="w-full">
        <TabsList className="grid grid-cols-2 w-full max-w-sm h-11 p-1 bg-muted">
          <TabsTrigger value="upload" className="data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2">
            <Upload className="h-4 w-4" /> {t("scan.tab.upload")}
          </TabsTrigger>
          <TabsTrigger value="camera" className="data-[state=active]:bg-background data-[state=active]:shadow-sm gap-2">
            <Camera className="h-4 w-4" /> {t("scan.tab.camera")}
          </TabsTrigger>
        </TabsList>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr,1fr]">
          {/* Left: input area */}
          <div className="space-y-4">
            <TabsContent value="upload" className="m-0">
              {!image ? (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="group w-full aspect-[4/3] rounded-2xl border-2 border-dashed border-border bg-background/40 hover:border-primary hover:bg-primary/5 transition-smooth grid place-items-center"
                >
                  <div className="text-center px-6">
                    <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary group-hover:scale-110 transition-smooth">
                      <ImagePlus className="h-7 w-7" />
                    </div>
                    <p className="mt-4 font-semibold">{t("scan.choose")}</p>
                    <p className="mt-1 text-xs text-muted-foreground">JPG · PNG · WEBP · max 6 MB</p>
                  </div>
                </button>
              ) : (
                <ImagePreview image={image} onClear={() => setImage(null)} replaceLabel={t("scan.replace")} onReplace={() => fileRef.current?.click()} />
              )}
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])}
              />
            </TabsContent>

            <TabsContent value="camera" className="m-0">
              <div className="relative aspect-[4/3] rounded-2xl overflow-hidden bg-black border border-border">
                {!image && (
                  <video ref={videoRef} className={cn("h-full w-full object-cover", !cameraOn && "opacity-0")} muted playsInline />
                )}
                {image && (
                  <img src={image} alt="captured" className="h-full w-full object-cover" />
                )}
                {!cameraOn && !image && (
                  <div className="absolute inset-0 grid place-items-center">
                    <Button variant="hero" size="lg" onClick={startCamera}>
                      <Camera className="h-4 w-4" />
                      {t("scan.camera.start")}
                    </Button>
                  </div>
                )}
                {cameraOn && (
                  <>
                    <div className="pointer-events-none absolute inset-x-0 top-0 h-1 bg-primary-glow shadow-glow animate-scan" />
                    <div className="absolute bottom-3 inset-x-0 flex justify-center gap-2">
                      <Button variant="hero" size="lg" onClick={capture}>
                        {t("scan.camera.capture")}
                      </Button>
                      <Button variant="secondary" size="lg" onClick={stopCamera}>
                        {t("scan.camera.stop")}
                      </Button>
                    </div>
                  </>
                )}
                {image && (
                  <div className="absolute top-2 right-2">
                    <Button variant="secondary" size="icon" onClick={() => setImage(null)}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>
            </TabsContent>

            <div className="rounded-xl border border-border/60 bg-muted/40 p-3.5 text-xs">
              <p className="font-semibold text-foreground mb-1.5">{t("scan.tips.title")}</p>
              <ul className="space-y-1 text-muted-foreground">
                <li>• {t("scan.tips.1")}</li>
                <li>• {t("scan.tips.2")}</li>
                <li>• {t("scan.tips.3")}</li>
              </ul>
            </div>
          </div>

          {/* Right: options */}
          <div className="space-y-5">
            <div>
              <label className="text-sm font-semibold mb-2 block">{t("scan.type")}</label>
              <div className="grid grid-cols-3 gap-2">
                {SCAN_TYPES.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setScanType(s)}
                    className={cn(
                      "rounded-xl border px-3 py-3 text-sm font-medium transition-smooth text-center",
                      scanType === s
                        ? "border-primary bg-primary/10 text-primary shadow-soft"
                        : "border-border bg-card hover:border-primary/40 hover:bg-muted"
                    )}
                  >
                    {t(`scan.type.${s}`)}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold mb-2 block">{t("scan.symptoms")}</label>
              <Textarea
                value={symptoms}
                onChange={(e) => setSymptoms(e.target.value)}
                placeholder={t("scan.symptoms.placeholder")}
                rows={4}
                maxLength={500}
                className="resize-none"
              />
            </div>

            <Button
              variant="hero"
              size="xl"
              className="w-full"
              onClick={submit}
              disabled={loading || !image}
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {t("scan.analyzing")}
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  {t("scan.analyze")}
                </>
              )}
            </Button>
          </div>
        </div>
      </Tabs>
    </div>
  );
};

const ImagePreview = ({
  image,
  onClear,
  onReplace,
  replaceLabel,
}: {
  image: string;
  onClear: () => void;
  onReplace: () => void;
  replaceLabel: string;
}) => (
  <div className="relative aspect-[4/3] rounded-2xl overflow-hidden border border-border bg-black/5">
    <img src={image} alt="Selected scan" className="h-full w-full object-cover" />
    <div className="absolute top-2 right-2 flex gap-1.5">
      <Button variant="secondary" size="sm" onClick={onReplace}>
        <RefreshCw className="h-3.5 w-3.5" />
        {replaceLabel}
      </Button>
      <Button variant="secondary" size="icon" onClick={onClear}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  </div>
);
