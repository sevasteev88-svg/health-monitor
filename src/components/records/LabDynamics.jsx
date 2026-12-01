import React, { useState } from 'react';
import { P } from '../../constants/index.js';
import { Card } from '../ui/index.jsx';
import { fmtDate, statusColor } from '../../utils/index.js';

export function LabDynamics({ records, isUk }) {
  const indicators = {};
  records.forEach(rec => {
    (rec.rows || []).forEach(row => {
      if (!row.name || !row.current) return;
      const num = parseFloat(String(row.current).replace(",", "."));
      if (isNaN(num)) return;
      const key = row.name.trim().toLowerCase();
      if (!indicators[key]) indicators[key] = { name: row.name.trim(), unit: row.unit, ref: row.ref, points: [] };
      indicators[key].points.push({ date: rec.date, value: num, status: row.status });
    });
  });

  const list = Object.values(indicators)
    .map(ind => ({ ...ind, points: ind.points.sort((a,b) => a.date.localeCompare(b.date)) }))
    .filter(ind => ind.points.length >= 2)
    .sort((a,b) => b.points.length - a.points.length);

  const [selected, setSelected] = useState(0);

  if (list.length === 0) {
    return (
      <div style={{ textAlign:"center", padding:"30px 0", color:P.textLight }}>
        <div style={{ fontSize:32, marginBottom:10 }}>📈</div>
        <div style={{ fontSize:13 }}>
          {isUk ? "Потрібно 2+ записи одного показника" : "Нужно 2+ записи одного показателя"}
        </div>
        <div style={{ fontSize:11, marginTop:6 }}>
          {isUk ? "Додайте кілька аналізів з однаковими показниками" : "Добавьте несколько анализов с одинаковыми показателями"}
        </div>
      </div>
    );
  }

  const ind = list[selected];
  const w = 300, h = 130;
  const vals = ind.points.map(p => p.value);
  const minV = Math.min(...vals), maxV = Math.max(...vals);
  const pad = (maxV - minV) * 0.2 || maxV * 0.1 || 1;
  const lo = minV - pad, hi = maxV + pad;
  const toY = (v) => h - ((v - lo) / (hi - lo)) * h;
  const stepX = ind.points.length > 1 ? w / (ind.points.length - 1) : 0;
  const path = ind.points.map((p, i) => `${i===0?"M":"L"}${i*stepX},${toY(p.value)}`).join(" ");

  const first = ind.points[0].value, last = ind.points[ind.points.length-1].value;
  const trend = last > first*1.02 ? "↑" : last < first*0.98 ? "↓" : "→";
  const trendColor = trend === "→" ? P.green : "#C9A020";

  return (
    <div>
      <div style={{ display:"flex", gap:6, marginBottom:12, overflowX:"auto", paddingBottom:4 }}>
        {list.map((item, i) => (
          <button key={i} onClick={()=>setSelected(i)} style={{
            flexShrink:0, background: selected===i?P.green:P.card,
            color: selected===i?"#fff":P.textMid,
            border:`1px solid ${selected===i?P.green:P.border}`,
            borderRadius:10, padding:"6px 12px", fontSize:11, fontWeight:600,
            cursor:"pointer", fontFamily:"inherit", whiteSpace:"nowrap",
          }}>{item.name}</button>
        ))}
      </div>

      <Card>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", marginBottom:10 }}>
          <div>
            <div style={{ fontSize:14, fontWeight:700, color:P.text }}>{ind.name}</div>
            {ind.ref && <div style={{ fontSize:11, color:P.textMid }}>{isUk?"Референс":"Референс"}: {ind.ref} {ind.unit}</div>}
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:20, fontWeight:800, color:P.text }}>
              {last} <span style={{ fontSize:11, fontWeight:400, color:P.textLight }}>{ind.unit}</span>
            </div>
            <div style={{ fontSize:11, color:trendColor, fontWeight:600 }}>
              {trend} {isUk?"остання":"последняя"}
            </div>
          </div>
        </div>

        <svg width="100%" viewBox={`0 0 ${w} ${h+20}`} style={{ overflow:"visible" }}>
          {[0, 0.25, 0.5, 0.75, 1].map((f,i) => (
            <line key={i} x1={0} y1={h*f} x2={w} y2={h*f} stroke={P.border} strokeWidth={0.5} strokeDasharray="3,3" />
          ))}
          <path d={path} fill="none" stroke={P.green} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
          {ind.points.map((p, i) => (
            <g key={i}>
              <circle cx={i*stepX} cy={toY(p.value)} r={4} fill={statusColor(p.status)} stroke="#fff" strokeWidth={1.5} />
              <text x={i*stepX} y={toY(p.value)-10} textAnchor="middle" fontSize={9} fontWeight={700} fill={P.text}>{p.value}</text>
            </g>
          ))}
          {ind.points.map((p, i) => (
            <text key={i} x={i*stepX} y={h+14} textAnchor="middle" fontSize={8} fill={P.textLight}>
              {p.date.slice(5).replace("-",".")}
            </text>
          ))}
        </svg>

        <div style={{ marginTop:10, borderTop:`1px solid ${P.border}`, paddingTop:8 }}>
          {ind.points.slice().reverse().map((p, i) => (
            <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"3px 0" }}>
              <span style={{ fontSize:11, color:P.textMid }}>{fmtDate(p.date)}</span>
              <span style={{ display:"flex", alignItems:"center", gap:6 }}>
                <span style={{ width:7, height:7, borderRadius:"50%", background:statusColor(p.status) }} />
                <span style={{ fontSize:12, fontWeight:700, color:statusColor(p.status) }}>{p.value} {ind.unit}</span>
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
