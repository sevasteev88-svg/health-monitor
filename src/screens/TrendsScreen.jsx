import React, { useState } from 'react';
import { ResponsiveContainer, ComposedChart, LineChart, BarChart, Line, Bar, XAxis, YAxis, Tooltip, ReferenceLine, CartesianGrid } from 'recharts';
import { P, LANGS } from '../constants/index.js';
import { Card, Btn, SectionLabel, Modal } from '../components/ui/index.jsx';
import {
  localDateStr, parseLocalDate, fmtDate, fmtTime, statusColor,
  evalBP, evalPulse, evalWater, evalSleep, evalSpo2, evalTemp,
  evalSteps, evalMood, evalGlucose, evalResp, evalVo2, evalRestPulse,
  stabilityStatus, evalAsym, evalStepLen,
} from '../utils/index.js';
import { useApp } from '../contexts/AppContext.jsx';
import { generateDoctorSummary } from '../services/gemini.js';

export function TrendsScreen() {
  const { vitals, currentProfile, norms, T, lang, medications, medLogs, medRecords, deleteVital } = useApp();
  const isUk = lang === "uk";
  const [period, setPeriod] = useState(7);
  const [tab, setTab] = useState("bp");
  const [overlay, setOverlay] = useState("none"); // "none" | "meds" | "sleep" | "mood"
  const [confirmDel, setConfirmDel] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiText, setAiText] = useState("");
  const [aiModal, setAiModal] = useState(false);
  const [aiCopied, setAiCopied] = useState(false);

  const tabs = [
    { id:"bp",     icon:"❤️", label: T.pressure },
    { id:"glucose",icon:"🩸", label: T.glucose },
    { id:"pulse",  icon:"💗", label: T.pulse },
    { id:"water",  icon:"💧", label: T.water },
    { id:"sleep",  icon:"🌙", label: T.sleep },
    { id:"weight", icon:"⚖️", label: T.weight },
    { id:"temp",   icon:"🌡️", label: T.temp },
    { id:"spo2",   icon:"🫁", label: "SpO₂" },
    { id:"hrv",    icon:"📊", label: T.hrv },
    { id:"steps",  icon:"🏃", label: T.steps },
    { id:"mood",   icon:"😊", label: T.mood },
    { id:"resp",   icon:"🌬️", label: T.resp },
    { id:"vo2",    icon:"🫀", label: T.vo2 },
    { id:"restpulse", icon:"💤", label: T.restPulse },
    { id:"stability", icon:"🚶", label: T.stability },
    { id:"asym",   icon:"🦶", label: T.asym },
    { id:"steplen",icon:"📏", label: T.stepLen },
  ];

  // Build date range
  const getDays = (n) => {
    const days = [];
    for (let i = n - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      days.push(localDateStr(d));
    }
    return days;
  };

  const days = getDays(period);

  // Filter vitals for current profile
  const pv = vitals.filter(v => v.profileId === currentProfile.id);

  // ── BP data + correlation overlays ───────────────────────────────────────────
  const myActiveMeds = medications.filter(m => m.profileId === currentProfile.id && m.active !== false);

  const bpData = days.map(d => {
    const entries = pv.filter(v => v.type === "bp" && v.date.startsWith(d));
    const sleepEntries = pv.filter(v => v.type === "sleep" && v.date.startsWith(d) && v.value > 0);
    const moodEntries = pv.filter(v => v.type === "mood" && v.date.startsWith(d) && v.value > 0);

    const sleepVal = sleepEntries.length
      ? +(sleepEntries.reduce((s, e) => s + e.value, 0) / sleepEntries.length).toFixed(1)
      : null;
    const moodVal = moodEntries.length
      ? +(moodEntries.reduce((s, e) => s + e.value, 0) / moodEntries.length).toFixed(1)
      : null;

    let medPct = null;
    if (myActiveMeds.length > 0) {
      const dow = parseLocalDate(d).getDay();
      let total = 0, taken = 0;
      myActiveMeds.forEach(med => {
        const mDays = med.days?.length > 0 ? med.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
        if (!mDays.includes(dow)) return;
        (med.times || []).forEach(t => {
          total++;
          const logKey = `${med.id}_${d}_${t}`;
          if (medLogs.find(l => l.key === logKey && l.status === "taken")) taken++;
        });
      });
      if (total > 0) medPct = Math.round((taken / total) * 100);
    }

    const base = { date: d, label: d.slice(5).replace("-", "."), medPct, sleepVal, moodVal };
    if (!entries.length) return base;
    const avgSys = Math.round(entries.reduce((s, e) => s + e.sys, 0) / entries.length);
    const avgDia = Math.round(entries.reduce((s, e) => s + e.dia, 0) / entries.length);
    return { ...base, sys: avgSys, dia: avgDia };
  });
  const bpFilled = bpData.filter(d => d.sys);

  // ── Pulse data ───────────────────────────────────────────────────────────────
  const pulseData = days.map(d => {
    const entries = pv.filter(v => (v.type === "pulse" || (v.type === "bp" && v.pulse)) && v.date.startsWith(d));
    if (!entries.length) return { date: d, label: d.slice(5).replace("-", ".") };
    const vals = entries.map(e => e.type === "pulse" ? e.value : e.pulse).filter(Boolean);
    const avg = Math.round(vals.reduce((s, v) => s + v, 0) / vals.length);
    return { date: d, label: d.slice(5).replace("-", "."), value: avg };
  });
  const pulseFilled = pulseData.filter(d => d.value);

  // ── Water data ───────────────────────────────────────────────────────────────
  const waterData = days.map(d => {
    const list = pv.filter(v => v.type === "water" && v.date.startsWith(d)).sort((a, b) => b.date.localeCompare(a.date));
    const hasDailyTotal = list.find(v => v.value >= 1.0);
    const total = hasDailyTotal ? hasDailyTotal.value : list.reduce((s, e) => s + (e.value || 0), 0);
    return { date: d, label: d.slice(5).replace("-", "."), value: total > 0 ? +total.toFixed(2) : null };
  });

  // ── Sleep data ───────────────────────────────────────────────────────────────
  const sleepData = days.map(d => {
    const entries = pv.filter(v => v.type === "sleep" && v.date.startsWith(d));
    if (!entries.length) return { date: d, label: d.slice(5).replace("-", ".") };
    const avg = +(entries.reduce((s, e) => s + e.value, 0) / entries.length).toFixed(1);
    return { date: d, label: d.slice(5).replace("-", "."), value: avg };
  });
  const sleepFilled = sleepData.filter(d => d.value);

  // ── New vitals data ───────────────────────────────────────────────────────────
  const simpleData = (type) => days.map(d => {
    const entries = pv.filter(v => v.type === type && v.date.startsWith(d));
    if (!entries.length) return { date:d, label:d.slice(5).replace("-",".") };
    const avg = +(entries.reduce((s,e)=>s+e.value,0)/entries.length).toFixed(1);
    return { date:d, label:d.slice(5).replace("-","."), value:avg };
  });
  const stepsData = days.map(d => {
    const vals = pv.filter(v=>v.type==="steps"&&v.date.startsWith(d)).map(e=>e.value||0);
    const maxSteps = vals.length ? Math.max(...vals) : 0;
    return { date:d, label:d.slice(5).replace("-","."), value: maxSteps>0?maxSteps:null };
  });
  const weightData  = simpleData("weight");
  const tempData    = simpleData("temp");
  const spo2Data    = simpleData("spo2");
  const hrvData     = simpleData("hrv");
  const moodData    = simpleData("mood");
  const glucoseData = simpleData("glucose");
  const respData    = simpleData("resp");
  const vo2Data     = simpleData("vo2");
  const restPulseData = simpleData("restpulse");
  const asymData    = simpleData("asym");
  const stepLenData = simpleData("steplen");

  const stabData = days.map(d => {
    const entries = pv.filter(v => v.type === "stability" && v.date.startsWith(d));
    if (!entries.length) return { date: d, label: d.slice(5).replace("-", ".") };
    const latest = entries.sort((a, b) => b.date.localeCompare(a.date))[0];
    const score = latest.stabValue === "ok" ? 3 : latest.stabValue === "low" ? 2 : 1;
    return { date: d, label: d.slice(5).replace("-", "."), value: score, stabValue: latest.stabValue };
  });

  // ── Stats helper ─────────────────────────────────────────────────────────────
  const stats = (arr, key = "value") => {
    const vals = arr.map(d => d[key]).filter(v => v != null && v > 0);
    if (!vals.length) return null;
    return {
      avg: +(vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1),
      min: Math.min(...vals),
      max: Math.max(...vals),
      count: vals.length,
    };
  };

  // ── Thin x-axis labels for long periods ──────────────────────────────────────
  const tickInterval = period === 7 ? 0 : period === 30 ? 4 : 13;

  // ── Recharts custom dot (hide null) ─────────────────────────────────────────
  const CustomDot = (props) => {
    const { cx, cy, payload, dataKey } = props;
    if (!payload[dataKey]) return null;
    return <circle cx={cx} cy={cy} r={3} fill={props.fill || P.green} stroke="none" />;
  };

  // ── Period label for stats cards ─────────────────────────────────────────────
  const periodLabel = period === 7
    ? (T === LANGS.uk ? "7 днів" : "7 дней")
    : period === 30
    ? (T === LANGS.uk ? "30 днів" : "30 дней")
    : (T === LANGS.uk ? "3 місяці" : "3 месяца");

  const periods = [
    { v: 7,  label: T === LANGS.uk ? "7 днів"   : "7 дней" },
    { v: 30, label: T === LANGS.uk ? "30 днів"  : "30 дней" },
    { v: 90, label: T === LANGS.uk ? "3 місяці" : "3 месяца" },
  ];

  const tooltipStyle = {
    background: P.card, border: `1px solid ${P.border}`,
    borderRadius: 10, fontSize: 12, fontFamily: "inherit",
  };

  // ── Render chart by tab ───────────────────────────────────────────────────────
  const renderChart = () => {
    if (tab === "bp") {
      const st = stats(bpFilled, "sys");
      const stD = stats(bpFilled, "dia");
      const overlayKey = overlay === "meds" ? "medPct" : overlay === "sleep" ? "sleepVal" : overlay === "mood" ? "moodVal" : null;
      const overlayDomain = overlay === "meds" ? [0, 100] : overlay === "sleep" ? [0, 12] : [0, 10];
      const overlayColor = overlay === "meds" ? "#A8C5DA" : overlay === "sleep" ? P.sand : "#C5A8DA";

      // Compute correlation insight
      let insight = null;
      if (overlay === "sleep") {
        const goodSleep = bpFilled.filter(d => d.sleepVal != null && d.sleepVal >= (norms.sleepGoal || 7));
        const poorSleep = bpFilled.filter(d => d.sleepVal != null && d.sleepVal < (norms.sleepGoal || 7));
        if (goodSleep.length >= 1 && poorSleep.length >= 1) {
          const avgGood = Math.round(goodSleep.reduce((s, d) => s + d.sys, 0) / goodSleep.length);
          const avgPoor = Math.round(poorSleep.reduce((s, d) => s + d.sys, 0) / poorSleep.length);
          insight = isUk
            ? `💡 При сні ≥${norms.sleepGoal || 7} год середній тиск: ${avgGood}, при недосипі: ${avgPoor} мм.рт.ст`
            : `💡 При сне ≥${norms.sleepGoal || 7} ч среднее давление: ${avgGood}, при недосыпе: ${avgPoor} мм.рт.ст`;
        }
      } else if (overlay === "meds") {
        const fullMeds = bpFilled.filter(d => d.medPct === 100);
        const missedMeds = bpFilled.filter(d => d.medPct != null && d.medPct < 100);
        if (fullMeds.length >= 1 && missedMeds.length >= 1) {
          const avgFull = Math.round(fullMeds.reduce((s, d) => s + d.sys, 0) / fullMeds.length);
          const avgMiss = Math.round(missedMeds.reduce((s, d) => s + d.sys, 0) / missedMeds.length);
          insight = isUk
            ? `💡 У дні 100% прийому ліків середній тиск: ${avgFull}, при пропусках: ${avgMiss} мм.рт.ст`
            : `💡 В дни 100% приёма лекарств среднее давление: ${avgFull}, при пропусках: ${avgMiss} мм.рт.ст`;
        }
      }

      return (
        <>
          <div style={{ display:"flex", gap:5, marginBottom:10, flexWrap:"wrap" }}>
            {[
              { id:"none", label: isUk ? "Лише тиск" : "Только давление" },
              { id:"meds", label: isUk ? "💊 + Ліки" : "💊 + Лекарства" },
              { id:"sleep", label: isUk ? "🌙 + Сон" : "🌙 + Сон" },
              { id:"mood", label: isUk ? "😊 + Стан" : "😊 + Состояние" },
            ].map(o => (
              <button key={o.id} onClick={() => setOverlay(o.id)} style={{
                background: overlay === o.id ? P.greenLight : P.bg,
                color: overlay === o.id ? P.green : P.textMid,
                border: `1px solid ${overlay === o.id ? P.green : P.border}`,
                borderRadius: 8, padding: "4px 9px", fontSize: 10, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
              }}>{o.label}</button>
            ))}
          </div>

          <ResponsiveContainer width="100%" height={190}>
            <ComposedChart data={bpData} margin={{ top: 8, right: overlayKey ? -10 : 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: P.textLight }} interval={tickInterval} />
              <YAxis yAxisId="bp" domain={[50, 180]} tick={{ fontSize: 9, fill: P.textLight }} />
              {overlayKey && (
                <YAxis yAxisId="corr" orientation="right" domain={overlayDomain} tick={{ fontSize: 8, fill: P.textLight }} />
              )}
              <Tooltip contentStyle={tooltipStyle}
                formatter={(v, name) => {
                  if (name === "sys") return [v, "Систола"];
                  if (name === "dia") return [v, isUk ? "Діастола" : "Диастола"];
                  if (name === "medPct") return [`${v}%`, isUk ? "Ліки" : "Лекарства"];
                  if (name === "sleepVal") return [`${v} ${T.hours}`, T.sleep];
                  if (name === "moodVal") return [`${v}/10`, T.mood];
                  return [v, name];
                }} />
              <ReferenceLine yAxisId="bp" y={norms.sysWarn}  stroke={P.warn}   strokeDasharray="4 2" label={{ value: `↑${norms.sysWarn}`, fontSize: 9, fill: P.warn, position: "right" }} />
              <ReferenceLine yAxisId="bp" y={norms.sysDanger} stroke={P.danger} strokeDasharray="4 2" label={{ value: `↑${norms.sysDanger}`, fontSize: 9, fill: P.danger, position: "right" }} />
              {overlayKey && (
                <Bar yAxisId="corr" dataKey={overlayKey} fill={overlayColor} opacity={0.35} radius={[4, 4, 0, 0]} />
              )}
              <Line yAxisId="bp" type="monotone" dataKey="sys" stroke={P.rose}  strokeWidth={2} dot={<CustomDot fill={P.rose} dataKey="sys" />} connectNulls={false} name="sys" />
              <Line yAxisId="bp" type="monotone" dataKey="dia" stroke={P.green} strokeWidth={2} dot={<CustomDot fill={P.green} dataKey="dia" />} connectNulls={false} name="dia" />
            </ComposedChart>
          </ResponsiveContainer>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 11, color: P.textMid, margin: "6px 0 10px" }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 12, height: 3, background: P.rose, display: "inline-block", borderRadius: 2 }} />
              Систола
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
              <span style={{ width: 12, height: 3, background: P.green, display: "inline-block", borderRadius: 2 }} />
              {isUk ? "Діастола" : "Диастола"}
            </span>
            {overlayKey && (
              <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ width: 10, height: 10, background: overlayColor, opacity: 0.6, display: "inline-block", borderRadius: 2 }} />
                {overlay === "meds" ? (isUk ? "Ліки (%)" : "Лекарства (%)") : overlay === "sleep" ? T.sleep : T.mood}
              </span>
            )}
          </div>
          {st && stD && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 }}>
              {[
                { l: T === LANGS.uk ? "Середнє" : "Среднее", v: `${st.avg}/${stD.avg}` },
                { l: "Min", v: `${stats(bpFilled.filter(d=>d.sys), "sys")?.min}/${stats(bpFilled, "dia")?.min}` },
                { l: "Max", v: `${st.max}/${stD.max}` },
              ].map(s => (
                <div key={s.l} style={{ background: P.bg, borderRadius: 10, padding: "8px 6px", textAlign: "center" }}>
                  <div style={{ fontSize: 9, color: P.textLight, fontWeight: 600 }}>{s.l}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: P.text, marginTop: 2 }}>{s.v}</div>
                </div>
              ))}
            </div>
          )}
          {insight && (
            <div style={{
              marginTop: 10, background: P.sandLight, borderRadius: 10,
              padding: "8px 12px", fontSize: 11, fontWeight: 600, color: P.text, lineHeight: 1.4,
            }}>
              {insight}
            </div>
          )}
          {!st && <EmptyChart label={T === LANGS.uk ? "Немає даних за цей період" : "Нет данных за этот период"} />}
        </>
      );
    }

    if (tab === "pulse") {
      const st = stats(pulseFilled);
      return (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={pulseData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: P.textLight }} interval={tickInterval} />
              <YAxis domain={[40, 140]} tick={{ fontSize: 9, fill: P.textLight }} />
              <Tooltip contentStyle={tooltipStyle}
                formatter={(v) => [`${v} ${T.pulseUnit}`, T.pulse]} />
              <ReferenceLine y={norms.pulseMin} stroke={P.warn} strokeDasharray="4 2" />
              <ReferenceLine y={norms.pulseMax} stroke={P.warn} strokeDasharray="4 2" />
              <Line type="monotone" dataKey="value" stroke={P.rose} strokeWidth={2}
                dot={<CustomDot fill={P.rose} dataKey="value" />} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
          {st ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, marginTop: 10 }}>
              {[
                { l: T === LANGS.uk ? "Середнє" : "Среднее", v: `${st.avg}` },
                { l: "Min", v: `${st.min}` },
                { l: "Max", v: `${st.max}` },
                { l: T === LANGS.uk ? "Записів" : "Записей", v: `${st.count}` },
              ].map(s => (
                <div key={s.l} style={{ background: P.bg, borderRadius: 10, padding: "8px 6px", textAlign: "center" }}>
                  <div style={{ fontSize: 9, color: P.textLight, fontWeight: 600 }}>{s.l}</div>
                  <div style={{ fontSize: 14, fontWeight: 700, color: P.text, marginTop: 2 }}>{s.v}</div>
                  <div style={{ fontSize: 8, color: P.textLight }}>{T.pulseUnit}</div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label={T === LANGS.uk ? "Немає даних за цей період" : "Нет данных за этот период"} />}
        </>
      );
    }

    if (tab === "water") {
      const st = stats(waterData.filter(d => d.value));
      return (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={waterData} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
              <XAxis dataKey="label" tick={{ fontSize: 9, fill: P.textLight }} interval={tickInterval} />
              <YAxis domain={[0, Math.max(norms.waterGoal + 1, 3)]} tick={{ fontSize: 9, fill: P.textLight }} />
              <Tooltip contentStyle={tooltipStyle}
                formatter={(v) => v ? [`${v} л`, T.water] : ["-", T.water]} />
              <ReferenceLine y={norms.waterGoal} stroke={P.green} strokeDasharray="4 2"
                label={{ value: `Ціль ${norms.waterGoal}л`, fontSize: 9, fill: P.green, position: "insideTopRight" }} />
              <Bar dataKey="value" fill={P.green} radius={[4, 4, 0, 0]} opacity={0.8} />
            </BarChart>
          </ResponsiveContainer>
          {st ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginTop: 10 }}>
              {[
                { l: T === LANGS.uk ? "Середнє" : "Среднее", v: `${st.avg} л` },
                { l: "Min", v: `${st.min} л` },
                { l: "Max", v: `${st.max} л` },
              ].map(s => (
                <div key={s.l} style={{ background: P.bg, borderRadius: 10, padding: "8px 6px", textAlign: "center" }}>
                  <div style={{ fontSize: 9, color: P.textLight, fontWeight: 600 }}>{s.l}</div>
                  <div style={{ fontSize: 13, fontWeight: 700, color: P.text, marginTop: 2 }}>{s.v}</div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label={T === LANGS.uk ? "Немає даних за цей період" : "Нет данных за этот период"} />}
        </>
      );
    }

    if (tab === "sleep") {
      // Check if any sleep entry has phases
      const hasPhases = pv.some(v => v.type==="sleep" && (v.sleepDeep||v.sleepCore||v.sleepRem));

      const sleepPhaseData = days.map(d => {
        const entries = pv.filter(v => v.type==="sleep" && v.date.startsWith(d));
        if (!entries.length) return { label:d.slice(5).replace("-",".") };
        const e = entries[0];
        if (hasPhases && (e.sleepDeep||e.sleepCore||e.sleepRem)) {
          return {
            label: d.slice(5).replace("-","."),
            deep:  e.sleepDeep  || 0,
            core:  e.sleepCore  || 0,
            rem:   e.sleepRem   || 0,
            awake: e.sleepAwake || 0,
          };
        }
        return { label:d.slice(5).replace("-","."), value: e.value };
      });

      const st2 = stats(sleepFilled);
      return (
        <>
          <ResponsiveContainer width="100%" height={180}>
            {hasPhases ? (
              <BarChart data={sleepPhaseData} margin={{ top:8, right:8, left:-20, bottom:0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
                <XAxis dataKey="label" tick={{ fontSize:9, fill:P.textLight }} interval={tickInterval} />
                <YAxis domain={[0,12]} tick={{ fontSize:9, fill:P.textLight }} />
                <Tooltip contentStyle={tooltipStyle}
                  formatter={(v,name)=>{
                    const uk = T === LANGS.uk;
                    const names = { deep:uk?"Глибокий":"Глубокий", core:"Core (легкий)", rem:"REM", awake:uk?"Прокидання":"Пробуждения", value:uk?"Загальний":"Общий" };
                    return [`${v} ${T.hours}`, names[name]||name];
                  }} />
                <ReferenceLine y={norms.sleepGoal} stroke={P.sand} strokeDasharray="4 2"
                  label={{ value:`${norms.sleepGoal}${T.hours}`, fontSize:9, fill:P.sand, position:"insideTopRight" }} />
                <Bar dataKey="deep"  stackId="s" fill="#5B8DB8" radius={[0,0,0,0]} />
                <Bar dataKey="core"  stackId="s" fill={P.green} radius={[0,0,0,0]} />
                <Bar dataKey="rem"   stackId="s" fill="#9B7EC8" radius={[0,0,0,0]} />
                <Bar dataKey="awake" stackId="s" fill={P.warn}  radius={[4,4,0,0]} />
                <Bar dataKey="value" fill={P.sand} radius={[4,4,0,0]} opacity={0.8} />
              </BarChart>
            ) : (
              <BarChart data={sleepData} margin={{ top:8, right:8, left:-20, bottom:0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
                <XAxis dataKey="label" tick={{ fontSize:9, fill:P.textLight }} interval={tickInterval} />
                <YAxis domain={[0,12]} tick={{ fontSize:9, fill:P.textLight }} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v)=>v?[`${v} ${T.hours}`,T.sleep]:["—",T.sleep]} />
                <ReferenceLine y={norms.sleepGoal} stroke={P.sand} strokeDasharray="4 2"
                  label={{ value:`${T===LANGS.uk?"Ціль":"Цель"} ${norms.sleepGoal}${T.hours}`, fontSize:9, fill:P.sand, position:"insideTopRight" }} />
                <Bar dataKey="value" fill={P.sand} radius={[4,4,0,0]} opacity={0.85} />
              </BarChart>
            )}
          </ResponsiveContainer>

          {/* Legend for phases */}
          {hasPhases && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:8, marginTop:6, fontSize:10 }}>
              {[
                { color:"#5B8DB8", label:T===LANGS.uk?"Глибокий":"Глубокий" },
                { color:P.green,   label:"Core" },
                { color:"#9B7EC8", label:"REM" },
                { color:P.warn,    label:T===LANGS.uk?"Прокидання":"Пробуждения" },
              ].map(l=>(
                <span key={l.label} style={{ display:"flex", alignItems:"center", gap:3, color:P.textMid }}>
                  <span style={{ width:10, height:10, background:l.color, borderRadius:2, display:"inline-block" }} />
                  {l.label}
                </span>
              ))}
            </div>
          )}

          {st2 ? (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:6, marginTop:10 }}>
              {[
                { l:T===LANGS.uk?"Середнє":"Среднее", v:`${st2.avg}${T.hours}` },
                { l:"Min",  v:`${st2.min}${T.hours}` },
                { l:"Max",  v:`${st2.max}${T.hours}` },
                { l:T===LANGS.uk?"Записів":"Записей", v:`${st2.count}` },
              ].map(s=>(
                <div key={s.l} style={{ background:P.bg, borderRadius:10, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:9, color:P.textLight, fontWeight:600 }}>{s.l}</div>
                  <div style={{ fontSize:14, fontWeight:700, color:P.text, marginTop:2 }}>{s.v}</div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label={T===LANGS.uk?"Немає даних за цей період":"Нет данных за этот период"} />}
        </>
      );
    }

    // ── Generic line chart for simple vitals ──────────────────────────────────
    const genericLine = (data, color, unit, refLines, domain, evalFn) => {
      const filled2 = data.filter(d => d.value);
      const st2 = stats(filled2);
      return (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <LineChart data={data} margin={{ top:8, right:8, left:-20, bottom:0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
              <XAxis dataKey="label" tick={{ fontSize:9, fill:P.textLight }} interval={tickInterval} />
              <YAxis domain={domain} tick={{ fontSize:9, fill:P.textLight }} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v)=>v?[`${v} ${unit}`,""]:["—",""]} />
              {(refLines||[]).map((r,i)=>(
                <ReferenceLine key={i} y={r.y} stroke={r.color} strokeDasharray="4 2"
                  label={{ value:r.label, fontSize:9, fill:r.color, position:"insideTopRight" }} />
              ))}
              <Line type="monotone" dataKey="value" stroke={color} strokeWidth={2}
                dot={<CustomDot fill={color} dataKey="value" />} connectNulls={false} />
            </LineChart>
          </ResponsiveContainer>
          {st2 ? (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:6, marginTop:10 }}>
              {[
                { l: T===LANGS.uk?"Середнє":"Среднее", v:`${st2.avg} ${unit}` },
                { l:"Min",  v:`${st2.min} ${unit}` },
                { l:"Max",  v:`${st2.max} ${unit}` },
                { l: T===LANGS.uk?"Записів":"Записей", v:`${st2.count}` },
              ].map(s=>(
                <div key={s.l} style={{ background:P.bg, borderRadius:10, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:9, color:P.textLight, fontWeight:600 }}>{s.l}</div>
                  <div style={{ fontSize:13, fontWeight:700, color:P.text, marginTop:2 }}>{s.v}</div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label={T===LANGS.uk?"Немає даних за цей період":"Нет данных за этот период"} />}
        </>
      );
    };
    const genericBar = (data, color, unit, refY, refLabel) => {
      const filled2 = data.filter(d=>d.value);
      const st2 = stats(filled2);
      return (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={data} margin={{ top:8, right:8, left:-20, bottom:0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
              <XAxis dataKey="label" tick={{ fontSize:9, fill:P.textLight }} interval={tickInterval} />
              <YAxis tick={{ fontSize:9, fill:P.textLight }} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v)=>v?[`${v} ${unit}`,""]:["—",""]} />
              {refY && <ReferenceLine y={refY} stroke={color} strokeDasharray="4 2"
                label={{ value:refLabel, fontSize:9, fill:color, position:"insideTopRight" }} />}
              <Bar dataKey="value" fill={color} radius={[4,4,0,0]} opacity={0.8} />
            </BarChart>
          </ResponsiveContainer>
          {st2 ? (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:6, marginTop:10 }}>
              {[
                { l: T===LANGS.uk?"Середнє":"Среднее", v:`${st2.avg} ${unit}` },
                { l:"Min", v:`${st2.min} ${unit}` },
                { l:"Max", v:`${st2.max} ${unit}` },
              ].map(s=>(
                <div key={s.l} style={{ background:P.bg, borderRadius:10, padding:"8px 6px", textAlign:"center" }}>
                  <div style={{ fontSize:9, color:P.textLight, fontWeight:600 }}>{s.l}</div>
                  <div style={{ fontSize:13, fontWeight:700, color:P.text, marginTop:2 }}>{s.v}</div>
                </div>
              ))}
            </div>
          ) : <EmptyChart label={T===LANGS.uk?"Немає даних за цей період":"Нет данных за этот период"} />}
        </>
      );
    };

    if (tab==="weight") return genericLine(weightData, P.sand, "кг",
      norms.heightCm ? [] : [], [40, 130]);
    if (tab==="temp")  return genericLine(tempData, P.rose, "°C",
      [{ y:norms.tempWarn||37, color:P.warn, label:`${norms.tempWarn||37}°` },
       { y:norms.tempDanger||37.5, color:P.danger, label:`${norms.tempDanger||37.5}°` }], [35, 42]);
    if (tab==="spo2")  return genericLine(spo2Data, "#A8C5DA", "%",
      [{ y:norms.spo2Warn||95, color:P.warn, label:`${norms.spo2Warn||95}%` }], [80, 101]);
    if (tab==="hrv")   return genericLine(hrvData, P.green, "мс",
      [{ y:norms.hrvMin||20, color:P.warn, label:`мін ${norms.hrvMin||20}мс` }], [0, 120]);
    if (tab==="steps") return genericBar(stepsData, P.green, T.stepsUnit,
      norms.stepsGoal, `Ціль ${(norms.stepsGoal||8000).toLocaleString()}`);
    if (tab==="glucose") return genericLine(glucoseData, "#E07070", "ммоль/л",
      [{ y:norms.glucoseFastWarn||6.1,   color:P.warn,   label:`${norms.glucoseFastWarn||6.1}` },
       { y:norms.glucoseFastDanger||7.0, color:P.danger, label:`${norms.glucoseFastDanger||7.0}` }], [3, 14]);
    if (tab==="mood")  return genericBar(moodData, "#C5A8DA", "/10", 7, "Норма 7+");
    if (tab==="resp")  return genericLine(respData, "#A8C5DA", "вд/хв",
      [{ y:norms.respMin||12, color:P.warn, label:`${norms.respMin||12}` },
       { y:norms.respMax||20, color:P.warn, label:`${norms.respMax||20}` }], [8, 28]);
    if (tab==="vo2")   return genericLine(vo2Data, P.rose, "мл/кг/хв",
      [{ y:norms.vo2Min||18, color:P.warn, label:`${norms.vo2Min||18}` }], [10, 50]);
    if (tab==="restpulse") return genericLine(restPulseData, P.green, "уд/хв",
      [{ y:norms.restPulseMax||75, color:P.warn, label:`${norms.restPulseMax||75}` }], [40, 100]);
    if (tab==="asym")  return genericLine(asymData, "#E0A070", "%",
      [{ y:norms.asymWarn||4, color:P.warn, label:`${norms.asymWarn||4}%` }], [0, 15]);
    if (tab==="steplen") return genericLine(stepLenData, "#70A0E0", "см",
      [{ y:norms.stepLenMin||50, color:P.warn, label:`${norms.stepLenMin||50}` }], [30, 100]);
    if (tab==="stability") {
      const filledStab = stabData.filter(d => d.value);
      return filledStab.length ? (
        <>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={stabData} margin={{ top:8, right:8, left:-20, bottom:0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={P.border} />
              <XAxis dataKey="label" tick={{ fontSize:9, fill:P.textLight }} interval={tickInterval} />
              <YAxis domain={[0, 3]} ticks={[1, 2, 3]} tickFormatter={(v) => v===3 ? "OK" : v===2 ? "Low" : "Bad"} tick={{ fontSize:9, fill:P.textLight }} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v===3 ? T.stabOk : v===2 ? T.stabLow : T.stabVeryLow, T.stability]} />
              <Bar dataKey="value" fill={P.green} radius={[4,4,0,0]} opacity={0.85} />
            </BarChart>
          </ResponsiveContainer>
          <div style={{ fontSize:11, color:P.textMid, textAlign:"center", marginTop:6 }}>
            {isUk ? `Оцінок за період: ${filledStab.length}` : `Оценок за период: ${filledStab.length}`}
          </div>
        </>
      ) : <EmptyChart label={isUk?"Немає даних за цей період":"Нет данных за этот период"} />;
    }
  };

  return (
    <div>
      <div style={{ fontSize: 18, fontWeight: 700, color: P.text, marginBottom: 14 }}>
        {T.trends}
      </div>

      {/* Period filter */}
      <div style={{ display: "flex", gap: 6, marginBottom: 14 }}>
        {periods.map(p => (
          <button key={p.v} onClick={() => setPeriod(p.v)} style={{
            flex: 1, background: period === p.v ? P.text : P.card,
            color: period === p.v ? "#fff" : P.textMid,
            border: `1px solid ${period === p.v ? P.text : P.border}`,
            borderRadius: 10, padding: "7px 4px", fontSize: 11,
            fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
          }}>{p.label}</button>
        ))}
      </div>

      {/* Indicator tabs — scrollable */}
      <div style={{ display:"flex", gap:6, marginBottom:12, overflowX:"auto", paddingBottom:4 }}>
        {tabs.map(t => (
          <button key={t.id} onClick={() => setTab(t.id)} style={{
            flexShrink:0, background: tab===t.id ? P.card : "transparent",
            border: `1px solid ${tab===t.id ? P.border : "transparent"}`,
            borderRadius: 12, padding: "8px 10px",
            boxShadow: tab===t.id ? "0 1px 4px rgba(44,40,37,0.08)" : "none",
            cursor: "pointer", display:"flex", flexDirection:"column", alignItems:"center", gap:2,
          }}>
            <span style={{ fontSize:16 }}>{t.icon}</span>
            <span style={{ fontSize:8, fontWeight: tab===t.id?700:500, color: tab===t.id?P.text:P.textLight, whiteSpace:"nowrap" }}>
              {t.label}
            </span>
          </button>
        ))}
      </div>

      {/* Chart card */}
      <Card>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: P.text }}>
            {tabs.find(t => t.id === tab)?.icon} {tabs.find(t => t.id === tab)?.label}
          </div>
          <div style={{ fontSize: 10, color: P.textLight, fontWeight: 600 }}>{periodLabel}</div>
        </div>
        {renderChart()}
      </Card>

      {/* History list with delete */}
      {(() => {
        const tabVitals = pv
          .filter(v => (v.type === tab || (tab === "pulse" && v.type === "bp" && v.pulse)) && v.date >= (days[0] || ""))
          .sort((a,b) => b.date.localeCompare(a.date))
          .slice(0, 20);
        if (!tabVitals.length) return null;
        const isUk2 = T === LANGS.uk;
        return (
          <Card>
            <SectionLabel>{isUk2 ? "ЗАПИСИ ЗА ПЕРІОД" : "ЗАПИСИ ЗА ПЕРИОД"}</SectionLabel>
            {tabVitals.map((v, i) => {
              const valStr = tab === "pulse" && v.type === "bp"
                ? `${v.pulse} ${T.pulseUnit} (${T.pressure} ${v.sys}/${v.dia})`
                : v.type==="bp"
                ? `${v.sys}/${v.dia} мм.рт.ст${v.pulse ? ` · ${v.pulse} уд/хв` : ""}`
                : v.type==="glucose" ? `${v.value} ммоль/л · ${v.glucoseCtx==="postmeal"?T.postmeal:T.fasting}`
                : v.type==="water" ? `${v.value} л`
                : v.type==="sleep" ? `${v.value} ${T.hours}`
                : v.type==="steps" ? `${v.value?.toLocaleString()} ${T.stepsUnit}`
                : v.type==="temp"  ? `${v.value}°C`
                : v.type==="spo2"  ? `${v.value}%`
                : v.type==="hrv"   ? `${v.value} мс`
                : v.type==="mood"  ? `${v.value}/10`
                : v.type==="resp"  ? `${v.value} вд/хв`
                : v.type==="vo2"   ? `${v.value} мл/кг/хв`
                : v.type==="restpulse" ? `${v.value} уд/хв`
                : v.type==="asym"  ? `${v.value}%`
                : v.type==="steplen" ? `${v.value} см`
                : v.type==="stability" ? (v.stabValue==="ok"?T.stabOk:v.stabValue==="low"?T.stabLow:T.stabVeryLow)
                : v.type==="weight"? `${v.value} кг`
                : `${v.value}`;
              const s = tab === "pulse" && v.type === "bp" ? evalPulse(v.pulse, norms)
                : v.type==="bp" ? evalBP(v.sys,v.dia,norms)
                : v.type==="glucose" ? evalGlucose(v.value,v.glucoseCtx,norms)
                : v.type==="pulse"  ? evalPulse(v.value,norms)
                : v.type==="spo2"   ? evalSpo2(v.value,norms)
                : v.type==="temp"   ? evalTemp(v.value,norms)
                : v.type==="sleep"  ? evalSleep(v.value,norms)
                : v.type==="water"  ? evalWater(v.value,norms)
                : v.type==="steps"  ? evalSteps(v.value,norms)
                : v.type==="mood"   ? evalMood(v.value)
                : v.type==="resp"   ? evalResp(v.value,norms)
                : v.type==="vo2"    ? evalVo2(v.value,norms)
                : v.type==="restpulse" ? evalRestPulse(v.value,norms)
                : v.type==="asym"   ? evalAsym(v.value,norms)
                : v.type==="steplen"? evalStepLen(v.value,norms)
                : v.type==="stability" ? stabilityStatus(v.stabValue)
                : "ok";
              return (
                <div key={v.id} style={{
                  display:"flex", alignItems:"center", gap:8,
                  padding:"6px 0", borderBottom: i<tabVitals.length-1?`1px solid ${P.border}`:"none",
                }}>
                  <div style={{ width:6, height:6, borderRadius:"50%", background:statusColor(s), flexShrink:0 }} />
                  <div style={{ flex:1 }}>
                    <span style={{ fontSize:13, fontWeight:600, color:P.text }}>{valStr}</span>
                  </div>
                  <div style={{ fontSize:10, color:P.textLight }}>
                    {fmtDate(v.date)} {fmtTime(v.date)}
                  </div>
                  <button onClick={() => setConfirmDel(v.id)} style={{
                    background:"none", border:"none", cursor:"pointer",
                    color:P.textLight, fontSize:13, padding:"2px",
                  }}>🗑</button>
                </div>
              );
            })}
          </Card>
        );
      })()}

      {/* AI Doctor Summary */}
      <Card style={{ marginTop: 10, background: P.greenLight, border: `1px solid ${P.green}` }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ fontSize: 26 }}>🤖</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: P.text }}>
              {isUk ? "AI-резюме для лікаря" : "AI-резюме для врача"}
            </div>
            <div style={{ fontSize: 11, color: P.textMid, marginTop: 2 }}>
              {isUk
                ? `Коротка виписка за ${periodLabel}: тиск, ліки, аналізи та питання лікарю`
                : `Краткая выписка за ${periodLabel}: давление, лекарства, анализы и вопросы врачу`}
            </div>
          </div>
          <Btn
            disabled={aiLoading}
            onClick={async () => {
              setAiLoading(true);
              try {
                const text = await generateDoctorSummary({
                  profile: currentProfile,
                  vitals,
                  medications,
                  medLogs,
                  medRecords,
                  norms,
                  days: period,
                  lang,
                });
                setAiText(text);
                setAiModal(true);
              } catch (err) {
                alert((isUk ? "Помилка AI-резюме: " : "Ошибка AI-резюме: ") + err.message);
              } finally {
                setAiLoading(false);
              }
            }}
            style={{ padding: "8px 14px", fontSize: 12, flexShrink: 0 }}
          >
            {aiLoading ? "⏳" : (isUk ? "Сформувати" : "Сформировать")}
          </Btn>
        </div>
      </Card>

      <Modal open={aiModal} onClose={() => setAiModal(false)}
        title={isUk ? "🤖 Резюме для лікаря" : "🤖 Резюме для врача"}>
        <div style={{
          background: P.card, border: `1px solid ${P.border}`, borderRadius: 12,
          padding: 12, fontSize: 13, color: P.text, lineHeight: 1.55,
          whiteSpace: "pre-wrap", maxHeight: "55vh", overflowY: "auto", marginBottom: 12,
        }}>
          {aiText}
        </div>
        {aiCopied && (
          <div style={{ color: P.green, fontSize: 12, fontWeight: 700, textAlign: "center", marginBottom: 8 }}>
            ✅ {T.reportCopied}
          </div>
        )}
        <div style={{ display: "flex", gap: 8 }}>
          <Btn
            outline
            color={P.green}
            style={{ flex: 1 }}
            onClick={async () => {
              if (navigator.clipboard) {
                await navigator.clipboard.writeText(aiText);
                setAiCopied(true);
                setTimeout(() => setAiCopied(false), 2500);
              }
            }}
          >
            📋 {isUk ? "Копіювати" : "Копировать"}
          </Btn>
          {navigator.share && (
            <Btn
              style={{ flex: 1 }}
              onClick={() => navigator.share({ title: `${T.appName} — ${currentProfile.name}`, text: aiText }).catch(() => {})}
            >
              💬 {isUk ? "Надіслати" : "Отправить"}
            </Btn>
          )}
        </div>
      </Modal>

      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)}
        title={T === LANGS.uk ? "Видалити запис?" : "Удалить запись?"}>
        <div style={{ display:"flex", gap:10 }}>
          <Btn onClick={() => setConfirmDel(null)} outline color={P.textMid} style={{ flex:1 }}>{T.no}</Btn>
          <Btn onClick={() => { deleteVital(confirmDel); setConfirmDel(null); }} color={P.danger} style={{ flex:1 }}>{T.yes}</Btn>
        </div>
      </Modal>
    </div>
  );
}

// ─── EMPTY CHART STATE ────────────────────────────────────────────────────────
export function EmptyChart({ label }) {
  return (
    <div style={{ textAlign: "center", padding: "20px 0", color: P.textLight }}>
      <div style={{ fontSize: 28, marginBottom: 8 }}>📭</div>
      <div style={{ fontSize: 12 }}>{label}</div>
    </div>
  );
}

