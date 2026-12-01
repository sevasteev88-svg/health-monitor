import { P } from '../constants';

export const hashPin = async (pin) => {
  if (!pin || String(pin).trim() === "") return null;
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(pin));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2,"0")).join("");
};

export const lsGet = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch { return def; } };
export const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

export const localDateStr = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};
export const localDateTimeStr = (d = new Date()) => {
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${localDateStr(d)}T${hh}:${mm}`;
};
export const parseLocalDate = (dateStr) => {
  const [y, m, day] = String(dateStr).slice(0, 10).split("-").map(Number);
  return new Date(y, (m || 1) - 1, day || 1);
};
export const fmtDate = (iso) => {
  const d = /^\d{4}-\d{2}-\d{2}$/.test(String(iso)) ? parseLocalDate(iso) : new Date(iso);
  return d.toLocaleDateString("uk-UA", { day: "2-digit", month: "2-digit", year: "numeric" });
};
export const fmtTime = (iso) => {
  const d = new Date(iso);
  return d.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" });
};
export const todayStr = () => localDateStr();

export const statusColor = (status) =>
  status === "ok" ? P.green : status === "warn" ? P.warn : P.danger;
export const statusBg = (status) =>
  status === "ok" ? P.greenLight : status === "warn" ? P.warnLight : P.dangerLight;

// ─── NORM EVALUATION ─────────────────────────────────────────────────────────
export const evalBP = (sys, dia, norms) => {
  if (sys < 90 || dia < 60) return "bad";
  if (sys < 95 || dia < 65) return "warn";
  const sysHigh = sys > norms.sysDanger, sysMid = sys > norms.sysWarn;
  const diaHigh = dia > norms.diaDanger, diaMid = dia > norms.diaWarn;
  if (sysHigh || diaHigh) return "bad";
  if (sysMid || diaMid) return "warn";
  return "ok";
};
export const evalPulse = (v, norms) => {
  if (v < norms.pulseMin || v > norms.pulseMax) return "bad";
  if (v < norms.pulseMin + 5 || v > norms.pulseMax - 5) return "warn";
  return "ok";
};
export const evalWater = (v, norms) => {
  if (v >= norms.waterGoal) return "ok";
  if (v >= norms.waterGoal * 0.6) return "warn";
  return "bad";
};
export const evalSleep = (v, norms) => {
  if (v >= norms.sleepGoal) return "ok";
  if (v >= norms.sleepGoal - 1) return "warn";
  return "bad";
};
export const evalSpo2  = (v, norms) => v >= (norms.spo2Warn||95) ? "ok" : v >= (norms.spo2Danger||90) ? "warn" : "bad";
export const evalTemp  = (v, norms) => {
  if (v < 35.0) return "bad";
  if (v < 35.5) return "warn";
  return v <= (norms.tempWarn||37.0) ? "ok" : v <= (norms.tempDanger||37.5) ? "warn" : "bad";
};
export const evalHrv   = (v, norms) => v >= (norms.hrvMin||20) ? "ok" : "warn";
export const evalSteps = (v, norms) => v >= (norms.stepsGoal||8000) ? "ok" : v >= (norms.stepsGoal||8000)*0.6 ? "warn" : "bad";
export const evalMood  = (v) => v >= 7 ? "ok" : v >= 4 ? "warn" : "bad";
export const evalWeight = (v, norms) => {
  if (!norms.heightCm) return "ok";
  const bmi = v / ((norms.heightCm/100)**2);
  if (bmi < 18.5 || bmi >= 30) return "bad";
  if (bmi >= 25) return "warn";
  return "ok";
};
export const calcBMI = (weight, heightCm) =>
  heightCm ? +(weight / ((heightCm/100)**2)).toFixed(1) : null;

export const evalGlucose = (v, ctx, norms) => {
  if (v < 3.5) return "bad";
  if (v < 3.9) return "warn";
  if (ctx === "postmeal") {
    if (v < (norms.glucosePostWarn || 7.8)) return "ok";
    if (v < (norms.glucosePostDanger || 11.1)) return "warn";
    return "bad";
  }
  if (v < (norms.glucoseFastWarn || 6.1)) return "ok";
  if (v < (norms.glucoseFastDanger || 7.0)) return "warn";
  return "bad";
};

export const evalResp = (v, norms) => {
  const lo = norms.respMin || 12, hi = norms.respMax || 20;
  if (v >= lo && v <= hi) return "ok";
  if (v >= lo - 2 && v <= hi + 2) return "warn";
  return "bad";
};
export const evalVo2 = (v, norms) => {
  const lo = norms.vo2Min || 18;
  if (v >= lo + 5) return "ok";
  if (v >= lo) return "warn";
  return "bad";
};
export const evalRestPulse = (v, norms) => {
  const lo = norms.restPulseMin || 50, hi = norms.restPulseMax || 75;
  if (v < lo - 5) return "bad";
  if (v < lo) return "warn";
  if (v <= hi) return "ok";
  if (v <= hi + 10) return "warn";
  return "bad";
};
export const stabilityStatus = (v) => v === "ok" ? "ok" : v === "low" ? "warn" : "bad";
export const evalAsym = (v, norms) => {
  const hi = norms.asymWarn || 4;
  if (v <= hi) return "ok";
  if (v <= hi + 3) return "warn";
  return "bad";
};
export const evalStepLen = (v, norms) => {
  const lo = norms.stepLenMin || 50;
  if (v >= lo) return "ok";
  if (v >= lo - 10) return "warn";
  return "bad";
};
