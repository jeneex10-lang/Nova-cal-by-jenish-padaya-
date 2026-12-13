import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Actor, CallEvent, Phase, Request, Urgency, WardRow } from "./types";
import { NURSE, PATIENT, URGENCY } from "./types";
import { sfx } from "./sound";

export const ARM_WINDOW = 3200;
export const SOLVED_HOLD = 6000;
export const ESCALATE_AFTER = 20000;

interface State {
  request: Request | null;
  events: CallEvent[];
  lastNurseMsg: string | null;
  escalated: boolean;
  seq: number;
}

type Action =
  | { type: "send"; urgency: Urgency; label: string; armed?: boolean }
  | { type: "escalate" }
  | { type: "unarm" }
  | { type: "reply"; kind: "pickup" | "way" | "medicine" | "solved" | "doctor" }
  | { type: "timeout" }
  | { type: "cancel" }
  | { type: "clear" }
  | { type: "reset" };

const initialState: State = {
  request: null,
  events: [
    {
      id: "seed",
      ts: Date.now(),
      actor: "system",
      urgency: "info",
      text: "Hotspot link established · bedside tablet paired with Station B",
    },
  ],
  lastNurseMsg: null,
  escalated: false,
  seq: 1,
};

function ev(
  seq: number,
  actor: Actor,
  urgency: Urgency,
  text: string,
  ts = Date.now()
): CallEvent {
  return { id: `${ts}-${seq}`, ts, actor, urgency, text };
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "send": {
      const ts = Date.now();
      const req: Request = {
        id: `r${state.seq}`,
        initial: action.urgency,
        urgency: action.urgency,
        label: action.label,
        createdAt: ts,
        phase: "sent",
        armed: action.armed,
      };
      return {
        ...state,
        seq: state.seq + 1,
        request: req,
        lastNurseMsg: null,
        escalated: false,
        events: [
          ev(state.seq, "patient", action.urgency, `${PATIENT.bed} · ${action.label}`, ts),
          ...state.events,
        ].slice(0, 40),
      };
    }

    case "escalate": {
      const ts = Date.now();
      if (!state.request) return state;
      return {
        ...state,
        seq: state.seq + 1,
        request: { ...state.request, urgency: "emergency", armed: false },
        events: [
          ev(
            state.seq,
            "system",
            "emergency",
            "Second press confirmed — request escalated to EMERGENCY",
            ts
          ),
          ...state.events,
        ].slice(0, 40),
      };
    }

    case "unarm": {
      if (!state.request?.armed) return state;
      return {
        ...state,
        seq: state.seq + 1,
        request: { ...state.request, armed: false },
        events: [
          ev(
            state.seq,
            "system",
            "help",
            "Emergency not confirmed in 3s — logged as a Help request",
            Date.now()
          ),
          ...state.events,
        ].slice(0, 40),
      };
    }

    case "reply": {
      const ts = Date.now();
      const req = state.request;
      if (!req) return state;
      const map: Record<
        string,
        { phase: Phase; nurse: string; patient: string; urgency?: Urgency }
      > = {
        pickup: {
          phase: "picked",
          nurse: "Call answered",
          patient: `${NURSE.name} picked up your call — stay where you are`,
        },
        way: {
          phase: "way",
          nurse: "On the way",
          patient: `${NURSE.name} is on the way to ${PATIENT.room} (ETA 2 min)`,
        },
        medicine: {
          phase: "medicine",
          nurse: "Medicine time",
          patient: "Medicine time — nurse is bringing your dose",
          urgency: "medicine",
        },
        solved: {
          phase: "solved",
          nurse: "Issue solved",
          patient: "Issue solved. Tap a button any time you need us again.",
        },
        doctor: {
          phase: req.phase,
          nurse: "Doctor paged",
          patient: "A doctor has been paged to your room",
        },
      };
      const m = map[action.kind];
      const urgency = m.urgency ?? req.urgency;
      return {
        ...state,
        seq: state.seq + 1,
        request: { ...req, phase: m.phase, urgency, armed: false },
        lastNurseMsg: m.patient,
        escalated: action.kind === "solved" ? false : state.escalated,
        events: [
          ev(state.seq, "nurse", urgency, `${NURSE.name}: ${m.nurse} — ${m.patient}`, ts),
          ...state.events,
        ].slice(0, 40),
      };
    }

    case "timeout": {
      const req = state.request;
      if (!req || state.escalated) return state;
      return {
        ...state,
        seq: state.seq + 1,
        escalated: true,
        request: { ...req, urgency: "emergency" },
        events: [
          ev(
            state.seq,
            "system",
            "emergency",
            "No response in 20s — auto-escalated to charge nurse, doctor paged",
            Date.now()
          ),
          ...state.events,
        ].slice(0, 40),
      };
    }

    case "cancel": {
      if (!state.request) return state;
      return {
        ...state,
        seq: state.seq + 1,
        request: null,
        lastNurseMsg: null,
        escalated: false,
        events: [
          ev(state.seq, "patient", "info", "Request cancelled by patient", Date.now()),
          ...state.events,
        ].slice(0, 40),
      };
    }

    case "clear": {
      return { ...state, request: null, lastNurseMsg: null };
    }

    case "reset":
      return { ...initialState, events: [{ ...initialState.events[0], ts: Date.now() }] };

    default:
      return state;
  }
}

const WARD_SEED: Omit<WardRow, "id" | "since">[] = [
  { bed: "Bed 214", name: "M. Mehta", urgency: "call", status: "waiting" },
  { bed: "Bed 118", name: "A. Shah", urgency: "medicine", status: "responding" },
  { bed: "Bed 207", name: "S. Desai", urgency: "help", status: "waiting" },
  { bed: "Bed 121", name: "P. Joshi", urgency: "info", status: "done" },
];

export function useNurseCall() {
  const [state, dispatch] = useReducer(reducer, initialState);
  const [now, setNow] = useState(() => Date.now());
  const [sound, setSound] = useState(true);
  const [wardTraffic, setWardTraffic] = useState(false);
  const [ward, setWard] = useState<WardRow[]>([]);
  const soundRef = useRef(sound);
  soundRef.current = sound;

  /* clock */
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const req = state.request;
  const urgency = req ? req.urgency : "info";
  const meta = URGENCY[urgency];
  const ringing = !!req && req.phase === "sent";

  const elapsed = req ? Math.max(0, Math.floor((now - req.createdAt) / 1000)) : 0;

  /* ---------- ward traffic simulation ---------- */
  useEffect(() => {
    if (!wardTraffic) {
      setWard([]);
      return;
    }
    setWard(WARD_SEED.map((r, i) => ({ ...r, id: `w${i}`, since: Date.now() - (i + 1) * 45000 })));
    const t = window.setInterval(() => {
      setWard((rows) => {
        const next = rows.map((r) => {
          if (r.status === "waiting" && Math.random() > 0.55)
            return { ...r, status: "responding" as const };
          if (r.status === "responding" && Math.random() > 0.5)
            return { ...r, status: "done" as const, urgency: "info" as const };
          return r;
        });
        const waiting = next.filter((r) => r.status === "waiting").length;
        if (waiting < 2) {
          const pool: Omit<WardRow, "id" | "since">[] = [
            { bed: "Bed 209", name: "K. Bhatt", urgency: "call", status: "waiting" },
            { bed: "Bed 233", name: "D. Rana", urgency: "medicine", status: "waiting" },
            { bed: "Bed 105", name: "H. Trivedi", urgency: "help", status: "waiting" },
            { bed: "Bed 220", name: "N. Vora", urgency: "call", status: "waiting" },
          ];
          const pick = pool[Math.floor(Math.random() * pool.length)];
          const fresh = next.filter((r) => r.status !== "done").slice(0, 5);
          return [
            ...fresh,
            { ...pick, id: `w${Date.now()}`, since: Date.now() },
          ].slice(0, 6);
        }
        return next;
      });
    }, 5000);
    return () => window.clearInterval(t);
  }, [wardTraffic]);

  /* ---------- audio ---------- */
  useEffect(() => {
    if (!soundRef.current) return;
    if (!ringing) return;
    if (urgency === "emergency") {
      sfx.siren();
      const t = window.setInterval(() => sfx.siren(), 1100);
      return () => window.clearInterval(t);
    }
    sfx.ring();
    const t = window.setInterval(() => sfx.ring(), 2200);
    return () => window.clearInterval(t);
  }, [ringing, urgency]);

  /* ---------- armed (double press) window ---------- */
  useEffect(() => {
    if (!req?.armed) return;
    const left = req.createdAt + ARM_WINDOW - now;
    if (left <= 0) dispatch({ type: "unarm" });
  }, [req?.armed, req?.createdAt, now]);

  /* ---------- escalation when nobody answers an emergency ---------- */
  useEffect(() => {
    if (!req || req.urgency !== "emergency" || req.phase !== "sent" || state.escalated) return;
    if (elapsed < ESCALATE_AFTER / 1000) return;
    dispatch({ type: "timeout" });
  }, [req, elapsed, state.escalated]);

  /* ---------- hold the solved state, then clear ---------- */
  useEffect(() => {
    if (req?.phase !== "solved") return;
    const t = window.setTimeout(() => dispatch({ type: "clear" }), SOLVED_HOLD);
    return () => window.clearTimeout(t);
  }, [req?.phase, req?.id]);

  /* ---------- actions ---------- */
  const send = useCallback((urgency: Urgency, label: string, armed = false) => {
    dispatch({ type: "send", urgency, label, armed });
  }, []);

  const pressEmergency = useCallback(() => {
    if (state.request && state.request.urgency === "emergency") return;
    if (state.request?.armed) dispatch({ type: "escalate" });
    else dispatch({ type: "send", urgency: "help", label: "HELP pressed", armed: true });
  }, [state.request]);

  const reply = useCallback(
    (kind: "pickup" | "way" | "medicine" | "solved" | "doctor") => dispatch({ type: "reply", kind }),
    []
  );

  const cancel = useCallback(() => dispatch({ type: "cancel" }), []);
  const clearAll = useCallback(() => dispatch({ type: "reset" }), []);

  const stationQueue = useMemo(() => {
    const active: WardRow[] = req
      ? [
          {
            id: req.id,
            bed: `${PATIENT.bed}`,
            name: PATIENT.name,
            urgency: req.urgency,
            status: req.phase === "sent" ? "waiting" : "responding",
            since: req.createdAt,
          },
        ]
      : [];
    return [...active, ...ward];
  }, [req, ward]);

  return {
    ...state,
    request: req,
    urgency,
    meta,
    ringing,
    now,
    elapsed,
    sound,
    setSound,
    wardTraffic,
    setWardTraffic,
    stationQueue,
    send,
    pressEmergency,
    reply,
    cancel,
    clearAll,
  };
}

export function fmtClock(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function fmtStamp(ts: number) {
  const d = new Date(ts);
  return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function fmtElapsed(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}
