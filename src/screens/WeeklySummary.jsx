import React, { useState } from 'react';
import { P } from '../constants/index.js';
import { Card } from '../components/ui/index.jsx';
import { localDateStr, parseLocalDate, statusColor, evalBP, evalPulse, evalWater, evalSleep, evalWeight, evalSteps, evalMood } from '../utils/index.js';

export function WeeklySummary({ vitals, medications, medLogs, profileId, norms, T, isUk }) {
  const [open, setOpen] = useState(false);

  // Last 7 days
  const days7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - i);
    return localDateStr(d);
  });
  const pv = vitals.filter(v => v.profileId === profileId && days7.includes(v.date.slice(0, 10)));

  // Helper: avg of type
  const avg = (type, key = "value") => {
    const vals = pv.filter(v => v.type === type).map(v => v[key]).filter(x => x != null && x > 0);
    return vals.length ? +(vals.reduce((s, v) => s + v, 0) / vals.length).toFixed(1) : null;
  };
  const avgBPSys = avg("bp", "sys");
  const avgBPDia = avg("bp", "dia");
  const avgPulse = avg("pulse");

  // Water — sum per day then avg
  const waterByDay = days7.map(d =>
    pv.filter(v => v.type === "water" && v.date.startsWith(d)).reduce((s, v) => s + (v.value || 0), 0)
  ).filter(x => x > 0);
  const avgWater = waterByDay.length ? +(waterByDay.reduce((s,v) => s+v, 0) / waterByDay.length).toFixed(1) : null;

  // Steps — sum per day then avg
  const stepsByDay = days7.map(d =>
    pv.filter(v => v.type === "steps" && v.date.startsWith(d)).reduce((s, v) => s + (v.value || 0), 0)
  ).filter(x => x > 0);
  const avgSteps = stepsByDay.length ? Math.round(stepsByDay.reduce((s,v) => s+v, 0) / stepsByDay.length) : null;

  const avgSleep  = avg("sleep");
  const avgWeight = avg("weight");
  const avgMood   = avg("mood");

  // BP trend (first half vs second half of week)
  const bpEntries = pv.filter(v => v.type === "bp").sort((a,b) => a.date.localeCompare(b.date));
  let bpTrend = null;
  if (bpEntries.length >= 4) {
    const half = Math.floor(bpEntries.length / 2);
    const early = bpEntries.slice(0, half).reduce((s,v) => s + v.sys, 0) / half;
    const late  = bpEntries.slice(half).reduce((s,v) => s + v.sys, 0) / (bpEntries.length - half);
    const diff = late - early;
    bpTrend = diff > 3 ? "↑" : diff < -3 ? "↓" : "→";
  }

  // Meds adherence
  const myMeds = medications.filter(m => m.profileId === profileId && m.active !== false);
  let medTotal = 0, medTaken = 0;
  myMeds.forEach(med => {
    const days2 = med.days?.length > 0 ? med.days.map(Number) : [0,1,2,3,4,5,6];
    days7.forEach(d => {
      const dow = parseLocalDate(d).getDay();
      if (!days2.includes(dow)) return;
      (med.times || []).forEach(t => {
        medTotal++;
        const logKey = `${med.id}_${d}_${t}`;
        if (medLogs.find(l => l.key === logKey && l.status === "taken")) medTaken++;
      });
    });
  });
  const medPct = medTotal > 0 ? Math.round(medTaken / medTotal * 100) : null;

  // Check if enough data
  const hasData = avgBPSys || avgPulse || avgWater || avgSleep || avgSteps || avgMood;
  if (!hasData) return null;

  const rows = [
    avgBPSys && avgBPDia && {
      icon:"❤️", label: T.pressure,
      val: `${avgBPSys}/${avgBPDia}`,
      unit: "мм.рт.ст",
      status: evalBP(avgBPSys, avgBPDia, norms),
      extra: bpTrend ? `${bpTrend} ${isUk?"тенденція":"тенденция"}` : null,
    },
    avgPulse && {
      icon:"💗", label: T.pulse, val: `${avgPulse}`, unit: T.pulseUnit,
      status: evalPulse(avgPulse, norms),
    },
    avgWater && {
      icon:"💧", label: T.water, val: `${avgWater}`, unit: `${isUk?"л/день":"л/день"}`,
      status: evalWater(avgWater, norms),
    },
    avgSleep && {
      icon:"🌙", label: T.sleep, val: `${avgSleep}`, unit: T.sleepUnit,
      status: evalSleep(avgSleep, norms),
    },
    avgWeight && {
      icon:"⚖️", label: T.weight, val: `${avgWeight}`, unit: "кг",
      status: evalWeight(avgWeight, norms),
    },
    avgSteps && {
      icon:"🏃", label: T.steps, val: avgSteps.toLocaleString(), unit: T.stepsUnit,
      status: evalSteps(avgSteps, norms),
    },
    avgMood && {
      icon:"😊", label: T.mood, val: `${avgMood}`, unit: "/10",
      status: evalMood(avgMood),
    },
  ].filter(Boolean);

  // Overall score
  const okCount   = rows.filter(r => r.status === "ok").length;
  const warnCount = rows.filter(r => r.status === "warn").length;
  const badCount  = rows.filter(r => r.status === "bad").length;
  const overallColor = badCount > 0 ? P.danger : warnCount > 0 ? P.warn : P.green;
  const overallBg    = badCount > 0 ? P.dangerLight : warnCount > 0 ? P.warnLight : P.greenLight;
  const overallLabel = badCount > 0
    ? (isUk ? "Є відхилення" : "Есть отклонения")
    : warnCount > 0
    ? (isUk ? "Потребує уваги" : "Требует внимания")
    : (isUk ? "Чудовий тиждень!" : "Отличная неделя!");

  return (
    <Card style={{ marginBottom:10, border:`1px solid ${overallBg}` }}>
      {/* Header */}
      <div onClick={() => setOpen(o => !o)} style={{
        display:"flex", justifyContent:"space-between", alignItems:"center", cursor:"pointer",
      }}>
        <div>
          <div style={{ fontSize:13, fontWeight:700, color:P.text }}>
            📊 {isUk ? "Підсумок тижня" : "Итог недели"}
          </div>
          <div style={{ fontSize:11, color:overallColor, fontWeight:600, marginTop:2 }}>
            {overallLabel}
          </div>
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          {/* Score pills */}
          <div style={{ display:"flex", gap:4 }}>
            {okCount   > 0 && <span style={{ background:P.greenLight,  color:P.green,  borderRadius:6, padding:"2px 7px", fontSize:10, fontWeight:700 }}>✓{okCount}</span>}
            {warnCount > 0 && <span style={{ background:P.warnLight,   color:"#C9A020",borderRadius:6, padding:"2px 7px", fontSize:10, fontWeight:700 }}>!{warnCount}</span>}
            {badCount  > 0 && <span style={{ background:P.dangerLight, color:P.danger, borderRadius:6, padding:"2px 7px", fontSize:10, fontWeight:700 }}>✗{badCount}</span>}
          </div>
          <span style={{ color:P.textLight, fontSize:13 }}>{open ? "▲" : "▼"}</span>
        </div>
      </div>

      {/* Expanded content */}
      {open && (
        <div style={{ marginTop:12, borderTop:`1px solid ${P.border}`, paddingTop:10 }}>
          {rows.map((row, i) => (
            <div key={i} style={{
              display:"flex", alignItems:"center", gap:8,
              padding:"6px 0", borderBottom: i<rows.length-1?`1px solid ${P.border}`:"none",
            }}>
              <div style={{ fontSize:16, width:22 }}>{row.icon}</div>
              <div style={{ flex:1 }}>
                <span style={{ fontSize:12, color:P.textMid }}>{row.label}</span>
                {row.extra && <span style={{ fontSize:10, color:P.textLight }}> · {row.extra}</span>}
              </div>
              <div style={{ fontSize:14, fontWeight:700, color:statusColor(row.status) }}>
                {row.val} <span style={{ fontSize:10, fontWeight:400, color:P.textLight }}>{row.unit}</span>
              </div>
              <div style={{
                width:7, height:7, borderRadius:"50%",
                background:statusColor(row.status), flexShrink:0,
              }} />
            </div>
          ))}

          {/* Meds adherence */}
          {medPct !== null && (
            <div style={{
              marginTop:10, background: medPct>=80?P.greenLight:medPct>=60?P.warnLight:P.dangerLight,
              borderRadius:10, padding:"8px 12px",
              display:"flex", justifyContent:"space-between", alignItems:"center",
            }}>
              <span style={{ fontSize:12, color:P.text, fontWeight:600 }}>
                💊 {isUk?"Ліки прийнято":"Лекарства приняты"}
              </span>
              <span style={{
                fontSize:14, fontWeight:800,
                color: medPct>=80?P.green:medPct>=60?"#C9A020":P.danger,
              }}>{medPct}%</span>
            </div>
          )}

          {/* Days with data */}
          <div style={{ marginTop:8, fontSize:10, color:P.textLight, textAlign:"center" }}>
            {isUk
              ? `Дані за ${pv.length > 0 ? new Set(pv.map(v=>v.date.slice(0,10))).size : 0} з 7 днів`
              : `Данные за ${pv.length > 0 ? new Set(pv.map(v=>v.date.slice(0,10))).size : 0} из 7 дней`}
          </div>
        </div>
      )}
    </Card>
  );
}

// ─── TODAY SCREEN ─────────────────────────────────────────────────────────────