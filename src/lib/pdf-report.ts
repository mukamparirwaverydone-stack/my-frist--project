import jsPDF from "jspdf";
import { ScanResult } from "./scan-types";

export interface DecisionLogPdf {
  requestId: string;
  engineVersion: string;
  timestamp: string;
  doctorName?: string | null;
  hospitalName?: string | null;
  totalScore: number;
  breakdown: { specialization: number; distance: number; workload: number; efficiency: number };
  reasoning: string;
  topCandidates?: { name: string; score: number; reason: string }[];
}

export const generateScanReport = (opts: {
  patientEmail?: string;
  scanType: string;
  symptoms?: string;
  result: ScanResult;
  hospital?: string;
  date?: Date;
  decisionLog?: DecisionLogPdf;
}) => {
  const { result, scanType, symptoms, patientEmail, hospital, decisionLog, date = new Date() } = opts;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  let y = 50;

  // Header
  doc.setFillColor(20, 88, 116);
  doc.rect(0, 0, W, 80, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(22);
  doc.text("MediRoute AI", 40, 38);
  doc.setFontSize(11);
  doc.setFont("helvetica", "normal");
  doc.text("Smart Health. Right Route. Better Care.", 40, 58);
  doc.setFontSize(9);
  doc.text(`Generated ${date.toLocaleString()}`, W - 40, 38, { align: "right" });

  doc.setTextColor(20, 20, 20);
  y = 110;

  const section = (title: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(20, 88, 116);
    doc.text(title, 40, y);
    y += 8;
    doc.setDrawColor(20, 88, 116);
    doc.line(40, y, W - 40, y);
    y += 16;
    doc.setTextColor(20, 20, 20);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
  };

  const line = (label: string, value: string) => {
    doc.setFont("helvetica", "bold");
    doc.text(`${label}:`, 40, y);
    doc.setFont("helvetica", "normal");
    const v = doc.splitTextToSize(value || "—", W - 160);
    doc.text(v, 160, y);
    y += v.length * 14 + 4;
  };

  const list = (items: string[]) => {
    if (!items?.length) {
      doc.text("—", 40, y); y += 16; return;
    }
    items.forEach((it) => {
      const wrap = doc.splitTextToSize(`• ${it}`, W - 80);
      if (y > 760) { doc.addPage(); y = 50; }
      doc.text(wrap, 50, y);
      y += wrap.length * 14;
    });
    y += 6;
  };

  section("Patient");
  line("Patient", patientEmail || "Anonymous");
  line("Scan type", scanType);
  if (symptoms) line("Symptoms", symptoms);

  section("AI Screening Result");
  line("Risk level", result.risk.toUpperCase());
  const top = result.possibleConditions[0];
  if (top) {
    line("Most likely", `${top.name} (${Math.round(top.confidence)}% confidence)`);
    line("Rationale", top.rationale);
  }

  if (result.possibleConditions.length > 1) {
    section("Other possibilities");
    list(result.possibleConditions.slice(1).map((c) => `${c.name} — ${Math.round(c.confidence)}%`));
  }

  section("Findings");
  list(result.findings);

  section("Recommended next steps");
  list(result.nextSteps);

  section("Prevention tips");
  list(result.preventionTips);

  if (result.urgentSigns?.length) {
    section("Urgent warning signs");
    list(result.urgentSigns);
  }

  if (hospital) {
    section("Recommended hospital");
    doc.text(hospital, 40, y); y += 18;
  }

  if (y > 720) { doc.addPage(); y = 50; }
  section("Clinician guidance");
  line("Differential", result.doctorGuidance.differential.join(", "));
  line("Investigations", result.doctorGuidance.investigations.join(", "));
  line("May consider", result.doctorGuidance.medicationClasses.join(", "));
  line("Referral", result.doctorGuidance.referral);

  // ---- New: System Decision Log (additive only) ----
  if (decisionLog) {
    if (y > 640) { doc.addPage(); y = 50; }
    section("System Decision Log");
    line("Request ID", decisionLog.requestId);
    line("AI engine", decisionLog.engineVersion);
    line("Timestamp", new Date(decisionLog.timestamp).toLocaleString());
    if (decisionLog.doctorName) line("Assigned doctor", decisionLog.doctorName);
    if (decisionLog.hospitalName) line("Hospital", decisionLog.hospitalName);
    line("Total score", `${decisionLog.totalScore.toFixed(1)} / 100`);
    line("Specialization", `${decisionLog.breakdown.specialization} / 40`);
    line("Distance", `${decisionLog.breakdown.distance} / 30`);
    line("Workload", `${decisionLog.breakdown.workload} / 20`);
    line("Efficiency", `${decisionLog.breakdown.efficiency} / 10`);
    line("Reasoning", decisionLog.reasoning);

    if (decisionLog.topCandidates?.length) {
      if (y > 700) { doc.addPage(); y = 50; }
      section("Ranked candidates");
      list(decisionLog.topCandidates.map((c, i) => `${i + 1}. ${c.name} — ${c.score.toFixed(1)} (${c.reason})`));
    }
  }

  y += 10;
  doc.setFontSize(9);
  doc.setTextColor(120, 120, 120);
  const disc = doc.splitTextToSize(
    "This is an AI-assisted screening report — NOT a medical diagnosis. Final diagnosis and treatment must be provided by a licensed clinician.",
    W - 80
  );
  doc.text(disc, 40, y);

  doc.save(`mediroute-report-${Date.now()}.pdf`);
};
