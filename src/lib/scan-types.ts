export type Risk = "low" | "medium" | "high";

export interface PossibleCondition {
  name: string;
  confidence: number;
  rationale: string;
}

export interface DoctorGuidance {
  differential: string[];
  investigations: string[];
  medicationClasses: string[];
  referral: string;
}

export interface ScanResult {
  imageQuality: { usable: boolean; notes: string };
  findings: string[];
  possibleConditions: PossibleCondition[];
  risk: Risk;
  nextSteps: string[];
  preventionTips: string[];
  urgentSigns: string[];
  doctorGuidance: DoctorGuidance;
}

export type ScanType = "skin" | "face" | "eye" | "mouth" | "wound" | "nail";
