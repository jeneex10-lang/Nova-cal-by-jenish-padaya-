export type Urgency = "info" | "call" | "medicine" | "help" | "emergency";

export type Phase = "idle" | "sent" | "picked" | "way" | "medicine" | "solved";

export type Actor = "patient" | "nurse" | "system";

export interface CallEvent {
  id: string;
  ts: number;
  actor: Actor;
  urgency: Urgency;
  text: string;
}

export interface Request {
  id: string;
  /** what the patient originally pressed */
  initial: Urgency;
  /** current severity (can escalate help -> emergency) */
  urgency: Urgency;
  label: string;
  createdAt: number;
  phase: Phase;
  /** true while the emergency double-press confirm window is open */
  armed?: boolean;
}

export interface WardRow {
  id: string;
  bed: string;
  name: string;
  urgency: Urgency;
  status: "waiting" | "responding" | "done";
  since: number;
}

export const PATIENT = {
  name: "Ramesh Patel",
  bed: "Bed 302",
  room: "Room 3A",
  age: 68,
  tag: "Post-op · Day 2",
  allergy: "Penicillin",
};

export const NURSE = {
  name: "Riya Sharma",
  role: "RN · Ward 3",
  station: "Station B",
};

export interface UrgencyMeta {
  key: Urgency;
  label: string;
  /** short caption used on the status cards */
  caption: string;
  /** solid chip / button colours */
  chip: string;
  /** status card gradient */
  card: string;
  /** soft background + border */
  soft: string;
  dot: string;
  text: string;
  /** flat text colour used on dark TV panels */
  tv: string;
  rank: number;
}

export const URGENCY: Record<Urgency, UrgencyMeta> = {
  info: {
    key: "info",
    label: "All clear",
    caption: "No active request",
    chip: "bg-slate-500",
    card: "bg-gradient-to-br from-slate-600 to-slate-700 text-white",
    soft: "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:border-slate-700",
    dot: "bg-slate-400",
    text: "text-slate-500 dark:text-slate-400",
    tv: "text-slate-300",
    rank: 0,
  },
  call: {
    key: "call",
    label: "Call a Nurse",
    caption: "Patient is calling a nurse",
    chip: "bg-sky-500",
    card: "bg-gradient-to-br from-sky-500 to-blue-600 text-white",
    soft: "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/30",
    dot: "bg-sky-500",
    text: "text-sky-600 dark:text-sky-300",
    tv: "text-sky-300",
    rank: 2,
  },
  medicine: {
    key: "medicine",
    label: "Medicine",
    caption: "Medicine time — dose requested",
    chip: "bg-violet-500",
    card: "bg-gradient-to-br from-violet-500 to-purple-600 text-white",
    soft: "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/30",
    dot: "bg-violet-500",
    text: "text-violet-600 dark:text-violet-300",
    tv: "text-violet-300",
    rank: 1,
  },
  help: {
    key: "help",
    label: "Help",
    caption: "Patient needs assistance",
    chip: "bg-amber-500",
    card: "bg-gradient-to-br from-amber-400 to-orange-500 text-white",
    soft: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30",
    dot: "bg-amber-500",
    text: "text-amber-600 dark:text-amber-300",
    tv: "text-amber-300",
    rank: 3,
  },
  emergency: {
    key: "emergency",
    label: "Emergency",
    caption: "EMERGENCY — immediate response",
    chip: "bg-red-500",
    card: "bg-gradient-to-br from-red-500 to-rose-600 text-white",
    soft: "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/30",
    dot: "bg-red-500",
    text: "text-red-600 dark:text-red-300",
    tv: "text-red-300",
    rank: 4,
  },
};

export const PHASE_STEP: Record<Phase, number> = {
  idle: -1,
  sent: 1,
  picked: 2,
  way: 3,
  medicine: 3,
  solved: 4,
};
