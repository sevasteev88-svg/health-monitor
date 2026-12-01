import React from 'react';
import { P } from '../../constants/index.js';
import { Card } from '../ui/index.jsx';
import { fmtDate } from '../../utils/index.js';
import { StorageThumb, StorageFileChip } from './StorageMedia.jsx';

export function MedTimeline({ records, isUk, onOpenImg, onDelete }) {
  const events = records.map(r => {
    if (r.type === "lab") {
      const rows = r.rows || [];
      const warn = rows.filter(x => x.status === "warn").length;
      const bad  = rows.filter(x => x.status === "bad").length;
      return {
        id: r.id, date: r.date, kind: "lab", icon: "🩸", color: P.rose,
        title: r.category,
        subtitle: rows.length
          ? `${rows.length} ${isUk?"показників":"показателей"}${bad?` · ${bad} ${isUk?"відхил.":"откл."}`:warn?` · ${warn} ${isUk?"увага":"внимание"}`:""}`
          : (isUk?"без показників":"без показателей"),
        flag: bad ? "bad" : warn ? "warn" : "ok",
      };
    }
    if (r.type === "doc") {
      return {
        id: r.id, date: r.date, kind: "doc", icon: "👨‍⚕️", color: P.sand,
        title: r.specialty + (r.doctor ? ` — ${r.doctor}` : ""),
        subtitle: r.text ? (r.text.length > 70 ? r.text.slice(0,70)+"…" : r.text) : "",
        files: r.files || [],
      };
    }
    if (r.type === "symptom" || r.type === "voice_note" || r.type === "voice") {
      const isVoice = r.type === "voice_note" || r.type === "voice" || r.title?.includes("Голос");
      return {
        id: r.id, date: r.date, kind: r.type, 
        icon: isVoice ? "🎙️" : "📝", 
        color: isVoice ? P.green : P.text,
        title: r.title || (isVoice ? (isUk ? "Голосовий запис" : "Голосовая запись") : (isUk ? "Самопочуття" : "Самочувствие")),
        subtitle: r.description || r.note || r.text || "",
      };
    }
    return {
      id: r.id, date: r.date, kind: "img", icon: "🔬", color: "#A8C5DA",
      title: `${r.imgType} · ${r.bodyPart}`,
      subtitle: r.description ? (r.description.length > 70 ? r.description.slice(0,70)+"…" : r.description) : "",
      images: r.images || [],
    };
  }).sort((a,b) => b.date.localeCompare(a.date));

  if (events.length === 0) {
    return (
      <div style={{ textAlign:"center", padding:"40px 0", color:P.textLight }}>
        <div style={{ fontSize:36, marginBottom:10 }}>📅</div>
        <div style={{ fontSize:13 }}>{isUk?"Медкарта порожня":"Медкарта пуста"}</div>
        <div style={{ fontSize:11, marginTop:6 }}>
          {isUk?"Додайте аналізи, заключення або знімки":"Добавьте анализы, заключения или снимки"}
        </div>
      </div>
    );
  }

  const groups = {};
  events.forEach(e => {
    const d = new Date(e.date);
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push(e);
  });

  const monthNamesUk = ["січень","лютий","березень","квітень","травень","червень","липень","серпень","вересень","жовтень","листопад","грудень"];
  const monthNamesRu = ["январь","февраль","март","апрель","май","июнь","июль","август","сентябрь","октябрь","ноябрь","декабрь"];
  const months = isUk ? monthNamesUk : monthNamesRu;

  const flagColor = { ok:P.green, warn:P.warn, bad:P.danger };

  return (
    <div>
      {Object.entries(groups).map(([key, evts]) => {
        const [y, m] = key.split("-");
        return (
          <div key={key} style={{ marginBottom:16 }}>
            <div style={{ fontSize:11, fontWeight:700, color:P.textLight, marginBottom:8, textTransform:"capitalize" }}>
              {months[+m-1]} {y}
            </div>

            <div style={{ position:"relative", paddingLeft:24 }}>
              <div style={{ position:"absolute", left:7, top:4, bottom:4, width:2, background:P.border }} />

              {evts.map(e => (
                <div key={e.id} style={{ position:"relative", marginBottom:10 }}>
                  <div style={{
                    position:"absolute", left:-21, top:14,
                    width:14, height:14, borderRadius:"50%",
                    background:e.color, border:"2px solid #fff",
                    boxShadow:"0 0 0 1px "+P.border,
                  }} />
                  <Card style={{ marginBottom:0 }}>
                    <div style={{ display:"flex", alignItems:"flex-start", gap:10 }}>
                      <div style={{ fontSize:20 }}>{e.icon}</div>
                      <div style={{ flex:1, minWidth:0 }}>
                        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", gap:8 }}>
                          <div style={{ fontSize:13, fontWeight:700, color:P.text }}>{e.title}</div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            {e.flag && (
                              <div style={{ width:8, height:8, borderRadius:"50%", background:flagColor[e.flag], flexShrink:0 }} />
                            )}
                            {onDelete && (
                              <button
                                onClick={(ev) => {
                                  ev.stopPropagation();
                                  onDelete(e.id);
                                }}
                                style={{
                                  background: "none", border: "none", cursor: "pointer",
                                  color: P.textLight, fontSize: 13, padding: "2px 4px"
                                }}
                                title={isUk ? "Видалити" : "Удалить"}
                              >
                                🗑
                              </button>
                            )}
                          </div>
                        </div>
                        <div style={{ fontSize:10, color:P.textLight, marginBottom:e.subtitle?4:0 }}>{fmtDate(e.date)}</div>
                        {e.subtitle && (
                          <div style={{ fontSize:11, color:P.textMid, lineHeight:1.4 }}>{e.subtitle}</div>
                        )}
                        {e.images && e.images.length>0 && (
                          <div style={{ display:"flex", gap:4, marginTop:6 }}>
                            {e.images.slice(0,4).map((img,ii)=>(
                              <StorageThumb key={ii} item={img} size={44} onClick={onOpenImg} />
                            ))}
                            {e.images.length>4 && (
                              <div style={{ width:44, height:44, borderRadius:6, background:P.bg, display:"flex", alignItems:"center", justifyContent:"center", fontSize:11, color:P.textMid, fontWeight:700 }}>
                                +{e.images.length-4}
                              </div>
                            )}
                          </div>
                        )}
                        {e.files && e.files.length>0 && (
                          <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:6 }}>
                            {e.files.map((f, fi) => (
                              <StorageFileChip key={fi} item={f} onOpenImg={onOpenImg} />
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
