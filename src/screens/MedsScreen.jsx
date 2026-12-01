import React, { useState } from 'react';

import { P, LANGS } from '../constants/index.js';
import { Card, Btn, Modal, Field } from '../components/ui/index.jsx';
import { todayStr, fmtDate } from '../utils/index.js';
import { useApp } from '../contexts/AppContext.jsx';

const DAYS_UK = ["Нд","Пн","Вт","Ср","Чт","Пт","Сб"];
const DAYS_RU = ["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
const MED_COLORS = [P.rose, P.green, P.sand, "#A8C5DA", "#C5A8DA", "#DAC5A8", "#A8DAC5"];
const MED_UNITS  = ["мг", "мкг", "мл", "г", "крапель", "таб.", "капс."];

export function MedsScreen() {
  const { T, currentProfile, medications, addMedication, updateMedication, deleteMedication, toggleMedication,
          medLogs, addMedLog, medMeta, setMedMetaFor, adjustMedStock } = useApp();
  const isUk = T === LANGS.uk;

  const [view, setView]       = useState("today"); // "today" | "list"
  const [showAdd, setShowAdd] = useState(false);
  const [editMedId, setEditMedId] = useState(null);
  const [confirmDel, setConfirmDel] = useState(null);
  const [notifStatus, setNotifStatus] = useState(
    typeof Notification !== "undefined" ? Notification.permission : "denied"
  );

  // Form state
  const emptyForm = {
    name: "", dose: "", unit: MED_UNITS[0], times: ["08:00"],
    days: [], color: MED_COLORS[0],
    notes: "", active: true,
    stock: "", refillAt: "5", startDate: "", endDate: "",
  };
  const [form, setForm] = useState(emptyForm);

  // Request browser notifications
  const requestNotif = async () => {
    if (typeof Notification === "undefined") return;
    const perm = await Notification.requestPermission();
    setNotifStatus(perm);
  };

  // Profile medications
  const myMeds = medications.filter(m => m.profileId === currentProfile.id);
  const activeMeds = myMeds.filter(m => m.active !== false);

  // Today schedule — collect all time slots
  const today = todayStr();
  const todayDow = new Date().getDay(); // 0=Sun

  const schedule = [];
  activeMeds.forEach(med => {
    const meta = medMeta?.[med.id];
    if (meta?.startDate && today < meta.startDate) return;
    if (meta?.endDate && today > meta.endDate) return;
    // empty days array = every day (backwards compatible)
    const days = (med.days && med.days.length > 0)
      ? med.days.map(Number)
      : [0,1,2,3,4,5,6];
    if (!days.includes(Number(todayDow))) return;
    med.times.forEach(time => {
      const logKey = `${med.id}_${today}_${time}`;
      const log = medLogs.find(l => l.key === logKey);
      schedule.push({ med, time, logKey, status: log?.status || null });
    });
  });
  schedule.sort((a, b) => a.time.localeCompare(b.time));

  const markLog = (logKey, medId, status) => {
    addMedLog({ key: logKey, medId, profileId: currentProfile.id, date: today, status });
  };

  // Add time slot to form
  const addTime = () => setForm(f => ({ ...f, times: [...f.times, "12:00"] }));
  const removeTime = (i) => setForm(f => ({ ...f, times: f.times.filter((_, idx) => idx !== i) }));
  const updateTime = (i, v) => setForm(f => ({ ...f, times: f.times.map((t, idx) => idx === i ? v : t) }));
  const toggleDay = (d) => setForm(f => ({
    ...f, days: f.days.includes(d) ? f.days.filter(x => x !== d) : [...f.days, d],
  }));

  const handleAdd = async () => {
    if (!form.name.trim() || !form.dose) return;
    let targetId = editMedId;
    if (editMedId) {
      await updateMedication(editMedId, { ...form, name: form.name.trim() });
    } else {
      targetId = await addMedication({ ...form, name: form.name.trim(), profileId: currentProfile.id });
    }
    if (targetId) {
      const stockNum = form.stock !== "" && form.stock != null ? Math.max(0, Number(form.stock)) : null;
      const refillNum = form.refillAt !== "" && form.refillAt != null ? Math.max(1, Number(form.refillAt)) : 5;
      setMedMetaFor(targetId, {
        stock: stockNum,
        refillAt: refillNum,
        startDate: form.startDate || "",
        endDate: form.endDate || "",
      });
    }
    setForm(emptyForm);
    setEditMedId(null);
    setShowAdd(false);
  };

  const openEditMed = (med) => {
    const meta = medMeta?.[med.id] || {};
    setEditMedId(med.id);
    setForm({
      name: med.name || "",
      dose: med.dose ?? "",
      unit: med.unit || MED_UNITS[0],
      times: med.times?.length ? [...med.times] : ["08:00"],
      days: med.days ? [...med.days] : [],
      color: med.color || MED_COLORS[0],
      notes: med.notes || "",
      active: med.active !== false,
      stock: meta.stock != null ? String(meta.stock) : "",
      refillAt: meta.refillAt != null ? String(meta.refillAt) : "5",
      startDate: meta.startDate || "",
      endDate: meta.endDate || "",
    });
    setShowAdd(true);
  };

  // Notification bell — send test
  const sendTestNotif = () => {
    if (notifStatus === "granted") {
      new Notification("Health Monitor 💊", {
        body: isUk ? "Тест нагадування про ліки" : "Тест напоминания о лекарствах",
        icon: "/favicon.ico",
      });
    }
  };

  const DAYS = isUk ? DAYS_UK : DAYS_RU;

  return (
    <div>
      {/* Header */}
      <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
        <div style={{ fontSize:18, fontWeight:700, color:P.text }}>{T.meds}</div>
        <Btn onClick={() => { setEditMedId(null); setForm(emptyForm); setShowAdd(true); }}
          style={{ padding:"6px 14px", fontSize:12 }}>+ {isUk ? "Додати" : "Добавить"}</Btn>
      </div>

      {/* View toggle */}
      <div style={{ display:"flex", gap:6, marginBottom:14 }}>
        {[
          { id:"today", label: isUk ? "📅 Сьогодні" : "📅 Сегодня" },
          { id:"list",  label: isUk ? "💊 Всі ліки" : "💊 Все лекарства" },
        ].map(v => (
          <button key={v.id} onClick={() => setView(v.id)} style={{
            flex:1, background: view===v.id ? P.text : P.card,
            color: view===v.id ? "#fff" : P.textMid,
            border:`1px solid ${view===v.id ? P.text : P.border}`,
            borderRadius:10, padding:"7px 4px", fontSize:12,
            fontWeight:700, cursor:"pointer", fontFamily:"inherit",
          }}>{v.label}</button>
        ))}
      </div>

      {/* Notifications banner */}
      {notifStatus !== "granted" && (
        <Card style={{ background: P.sandLight, display:"flex", alignItems:"center", gap:12, marginBottom:4 }}>
          <div style={{ fontSize:24 }}>🔔</div>
          <div style={{ flex:1 }}>
            <div style={{ fontSize:13, fontWeight:700, color:P.text }}>
              {isUk ? "Увімкніть нагадування" : "Включите напоминания"}
            </div>
            <div style={{ fontSize:11, color:P.textMid }}>
              {isUk ? "Браузер нагадає про ліки вчасно" : "Браузер напомнит о лекарствах"}
            </div>
          </div>
          <Btn onClick={requestNotif} color={P.sand} style={{ padding:"6px 12px", fontSize:11 }}>
            {isUk ? "Дозволити" : "Разрешить"}
          </Btn>
        </Card>
      )}
      {notifStatus === "granted" && (
        <Card style={{ background: P.greenLight, display:"flex", alignItems:"center", gap:12, marginBottom:4 }}>
          <div style={{ fontSize:20 }}>✅</div>
          <div style={{ flex:1, fontSize:12, color:P.green, fontWeight:600 }}>
            {isUk ? "Нагадування увімкнено" : "Напоминания включены"}
          </div>
          <button onClick={sendTestNotif} style={{
            background:"none", border:`1px solid ${P.green}`, borderRadius:8,
            padding:"4px 10px", fontSize:11, color:P.green, cursor:"pointer", fontFamily:"inherit",
          }}>{isUk ? "Тест" : "Тест"}</button>
        </Card>
      )}

      {/* ── TODAY VIEW ── */}
      {view === "today" && (
        <>
          {schedule.length === 0 ? (
            <div style={{ textAlign:"center", padding:"40px 0", color:P.textLight }}>
              <div style={{ fontSize:36, marginBottom:10 }}>📭</div>
              <div style={{ fontSize:13 }}>
                {isUk ? "Немає ліків на сьогодні" : "Нет лекарств на сегодня"}
              </div>
              {activeMeds.length > 0 && (
                <div style={{ fontSize:11, marginTop:6 }}>
                  {isUk ? "Можливо, сьогодні не призначений день прийому" : "Возможно, сегодня не день приёма"}
                </div>
              )}
            </div>
          ) : (
            <>
              {/* Progress bar */}
              {(() => {
                const taken = schedule.filter(s => s.status === "taken").length;
                const pct = schedule.length ? taken / schedule.length : 0;
                return (
                  <Card style={{ background: P.greenLight, marginBottom:4 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, fontWeight:600, color:P.text, marginBottom:8 }}>
                      <span>{isUk ? "Прийнято сьогодні" : "Принято сегодня"}</span>
                      <span style={{ color:P.green }}>{taken} / {schedule.length}</span>
                    </div>
                    <div style={{ background:"#D5E8DA", borderRadius:99, height:8, overflow:"hidden" }}>
                      <div style={{ width:`${pct*100}%`, background:P.green, height:"100%", borderRadius:99, transition:"width 0.4s" }} />
                    </div>
                  </Card>
                );
              })()}

              {schedule.map((s, i) => {
                const isPast = s.time < new Date().toTimeString().slice(0,5);
                const meta = medMeta?.[s.med.id];
                const refillAt = meta?.refillAt ?? 5;
                const lowStock = meta?.stock != null && meta.stock <= refillAt;
                return (
                  <Card key={i} style={{ borderLeft:`3px solid ${s.med.color}` }}>
                    <div style={{ display:"flex", alignItems:"center", gap:12 }}>
                      {/* Color dot + time */}
                      <div style={{ textAlign:"center", minWidth:40 }}>
                        <div style={{ fontSize:11, fontWeight:700, color:P.textMid }}>{s.time}</div>
                        <div style={{ width:10, height:10, borderRadius:"50%", background:s.med.color, margin:"4px auto 0" }} />
                      </div>
                      {/* Med info */}
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:14, fontWeight:700, color:P.text }}>{s.med.name}</div>
                        <div style={{ fontSize:12, color:P.textMid }}>{s.med.dose} {s.med.unit}</div>
                        {s.med.notes && <div style={{ fontSize:10, color:P.textLight, marginTop:2 }}>{s.med.notes}</div>}
                        {meta?.stock != null && (
                          <div style={{
                            display:"inline-block", marginTop:4, fontSize:10, fontWeight:700,
                            padding:"2px 7px", borderRadius:6,
                            background: lowStock ? P.dangerLight : P.greenLight,
                            color: lowStock ? P.danger : P.green,
                          }}>
                            {lowStock
                              ? (isUk ? `📦 Залишилось ${meta.stock} — докупити!` : `📦 Осталось ${meta.stock} — докупить!`)
                              : (isUk ? `📦 Залишок: ${meta.stock}` : `📦 Остаток: ${meta.stock}`)}
                          </div>
                        )}
                      </div>
                      {/* Action buttons */}
                      <div style={{ display:"flex", flexDirection:"column", gap:4 }}>
                        {s.status === "taken" ? (
                          <button onClick={() => markLog(s.logKey, s.med.id, null)} title={isUk ? "Натисніть для скасування" : "Нажмите для отмены"} style={{ background:P.greenLight, color:P.green, border:`1px solid ${P.green}`, borderRadius:10, padding:"6px 12px", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>✓ {isUk ? "Прийнято" : "Принято"}</button>
                        ) : s.status === "skipped" ? (
                          <button onClick={() => markLog(s.logKey, s.med.id, null)} title={isUk ? "Натисніть для скасування" : "Нажмите для отмены"} style={{ background:P.warnLight, color:"#C9A020", border:`1px solid ${P.warn}`, borderRadius:10, padding:"5px 10px", fontSize:11, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>✕ {isUk ? "Пропущено" : "Пропущено"}</button>
                        ) : (
                          <div style={{ display:"flex", gap:4 }}>
                            <button onClick={() => markLog(s.logKey, s.med.id, "taken")} style={{
                              background:P.green, color:"#fff", border:"none", borderRadius:8,
                              padding:"8px 14px", fontSize:13, fontWeight:700, cursor:"pointer", minHeight:36, fontFamily:"inherit",
                            }}>✓ {isUk ? "Прийняти" : "Принять"}</button>
                            {isPast && (
                              <button onClick={() => markLog(s.logKey, s.med.id, "skipped")} style={{
                                background:P.warnLight, color:"#C9A020", border:"none", borderRadius:8,
                                padding:"8px 14px", fontSize:13, fontWeight:700, cursor:"pointer", minHeight:36, fontFamily:"inherit",
                              }}>✕</button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </>
          )}
        </>
      )}

      {/* ── ALL MEDS LIST VIEW ── */}
      {view === "list" && (
        <>
          {myMeds.length === 0 ? (
            <div style={{ textAlign:"center", padding:"40px 0", color:P.textLight }}>
              <div style={{ fontSize:36, marginBottom:10 }}>💊</div>
              <div style={{ fontSize:13 }}>{isUk ? "Список ліків порожній" : "Список лекарств пуст"}</div>
            </div>
          ) : (
            myMeds.map((med, i) => {
              const meta = medMeta?.[med.id];
              const refillAt = meta?.refillAt ?? 5;
              const lowStock = meta?.stock != null && meta.stock <= refillAt;
              return (
              <Card key={med.id} style={{ borderLeft:`3px solid ${med.color}` }}>
                <div style={{ display:"flex", alignItems:"flex-start", gap:12 }}>
                  <div style={{ width:10, height:10, borderRadius:"50%", background:med.color, marginTop:4, flexShrink:0 }} />
                  <div style={{ flex:1 }}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                      <div style={{ fontSize:15, fontWeight:700, color:P.text }}>{med.name}</div>
                      <div style={{ display:"flex", gap:6, alignItems:"center" }}>
                        <button onClick={() => toggleMedication(med.id)} style={{
                          background: med.active ? P.greenLight : P.border,
                          color: med.active ? P.green : P.textLight,
                          border:"none", borderRadius:8, padding:"3px 8px", fontSize:10,
                          fontWeight:700, cursor:"pointer",
                        }}>{med.active ? (isUk ? "Активний" : "Активный") : (isUk ? "Призупинено" : "На паузе")}</button>
                        <button onClick={() => openEditMed(med)} aria-label={isUk ? "Редагувати" : "Редактировать"} style={{
                          background:"none", border:"none", cursor:"pointer", color:P.textMid, fontSize:14, padding:"2px 4px",
                        }}>✏️</button>
                        <button onClick={() => setConfirmDel(med.id)} style={{
                          background:"none", border:"none", cursor:"pointer", color:P.textLight, fontSize:14,
                        }}>🗑</button>
                      </div>
                    </div>
                    <div style={{ fontSize:13, color:P.textMid, marginTop:2 }}>{med.dose} {med.unit}</div>
                    {/* Times */}
                    <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginTop:6 }}>
                      {med.times.map((t, ti) => (
                        <span key={ti} style={{ background:P.sandLight, color:P.sand, borderRadius:6, padding:"2px 7px", fontSize:10, fontWeight:600 }}>🕐 {t}</span>
                      ))}
                    </div>
                    {/* Days */}
                    <div style={{ display:"flex", gap:3, marginTop:6 }}>
                      {med.days && med.days.length > 0 ? DAYS.map((d, di) => (
                        <span key={di} style={{
                          width:22, height:22, borderRadius:"50%", display:"inline-flex",
                          alignItems:"center", justifyContent:"center", fontSize:8, fontWeight:700,
                          background: med.days.includes(di) ? med.color : P.border,
                          color: med.days.includes(di) ? "#fff" : P.textLight,
                        }}>{d}</span>
                      )) : (
                        <span style={{ fontSize:10, color:P.green, fontWeight:600, background:P.greenLight, borderRadius:8, padding:"2px 8px" }}>
                          {isUk ? "Щодня" : "Каждый день"}
                        </span>
                      )}
                    </div>
                    {(meta?.stock != null || meta?.endDate || meta?.startDate) && (
                      <div style={{ display:"flex", flexWrap:"wrap", alignItems:"center", gap:6, marginTop:8 }}>
                        {meta?.stock != null && (
                          <>
                            <span style={{
                              fontSize:11, fontWeight:700, padding:"3px 8px", borderRadius:8,
                              background: lowStock ? P.dangerLight : P.greenLight,
                              color: lowStock ? P.danger : P.green,
                            }}>
                              📦 {isUk ? `Залишок: ${meta.stock}` : `Остаток: ${meta.stock}`}
                              {lowStock ? (isUk ? " — докупити!" : " — докупить!") : ""}
                            </span>
                            <button onClick={() => adjustMedStock(med.id, 10)} style={{
                              background:P.bg, border:`1px solid ${P.border}`, borderRadius:8,
                              padding:"2px 8px", fontSize:10, fontWeight:700, color:P.textMid, cursor:"pointer", fontFamily:"inherit",
                            }}>+10</button>
                            <button onClick={() => adjustMedStock(med.id, 30)} style={{
                              background:P.bg, border:`1px solid ${P.border}`, borderRadius:8,
                              padding:"2px 8px", fontSize:10, fontWeight:700, color:P.textMid, cursor:"pointer", fontFamily:"inherit",
                            }}>+30</button>
                          </>
                        )}
                        {meta?.endDate && (
                          <span style={{
                            fontSize:11, fontWeight:600, padding:"3px 8px", borderRadius:8,
                            background:P.sandLight, color:P.textMid,
                          }}>
                            ⏳ {isUk ? "до" : "до"} {fmtDate(meta.endDate)}
                          </span>
                        )}
                      </div>
                    )}
                    {med.notes && <div style={{ fontSize:11, color:P.textLight, marginTop:6, fontStyle:"italic" }}>{med.notes}</div>}
                  </div>
                </div>
              </Card>
            );
            })
          )}
        </>
      )}

      {/* ── ADD / EDIT MEDICATION MODAL ── */}
      <Modal open={showAdd} onClose={() => { setShowAdd(false); setEditMedId(null); }}
        title={editMedId ? (isUk ? "💊 Редагувати препарат" : "💊 Редактировать препарат") : (isUk ? "💊 Новий препарат" : "💊 Новый препарат")}>
        <div style={{ maxHeight:"70vh", overflowY:"auto" }}>
          <Field label={isUk ? "Назва препарату" : "Название препарата"}
            value={form.name} onChange={v => setForm(f=>({...f,name:v}))} placeholder={isUk ? "Лізиноприл" : "Лизиноприл"} />
          <div style={{ display:"flex", gap:8, marginBottom:12 }}>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:4 }}>{isUk ? "Доза" : "Доза"}</div>
              <input type="number" value={form.dose} onChange={e=>setForm(f=>({...f,dose:e.target.value}))}
                placeholder="10" min={0} step={0.5}
                style={{ width:"100%", padding:"10px 12px", borderRadius:12, border:`1.5px solid ${P.border}`, fontSize:15, color:P.text, outline:"none", boxSizing:"border-box", fontFamily:"inherit" }} />
            </div>
            <div style={{ width:90 }}>
              <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:4 }}>{isUk ? "Одиниця" : "Единица"}</div>
              <select value={form.unit} onChange={e=>setForm(f=>({...f,unit:e.target.value}))}
                style={{ width:"100%", padding:"10px 8px", borderRadius:12, border:`1.5px solid ${P.border}`, fontSize:13, color:P.text, outline:"none", background:P.card, fontFamily:"inherit" }}>
                {MED_UNITS.map(u => <option key={u}>{u}</option>)}
              </select>
            </div>
          </div>

          {/* Times */}
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:6 }}>{isUk ? "Час прийому" : "Время приёма"}</div>
            {form.times.map((t, i) => (
              <div key={i} style={{ display:"flex", gap:6, marginBottom:6, alignItems:"center" }}>
                <input type="time" value={t} onChange={e => updateTime(i, e.target.value)}
                  style={{ flex:1, padding:"8px 10px", borderRadius:10, border:`1.5px solid ${P.border}`, fontSize:14, color:P.text, outline:"none", fontFamily:"inherit" }} />
                {form.times.length > 1 && (
                  <button onClick={() => removeTime(i)} style={{ background:P.dangerLight, color:P.danger, border:"none", borderRadius:8, width:30, height:30, cursor:"pointer", fontSize:14 }}>✕</button>
                )}
              </div>
            ))}
            <button onClick={addTime} style={{
              width:"100%", background:"transparent", border:`1.5px dashed ${P.border}`,
              borderRadius:10, padding:"7px", fontSize:11, color:P.textMid, cursor:"pointer", fontFamily:"inherit",
            }}>+ {isUk ? "Додати час" : "Добавить время"}</button>
          </div>

          {/* Days of week */}
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:6 }}>{isUk ? "Дні тижня" : "Дни недели"}</div>
            {/* Quick buttons */}
            <div style={{ display:"flex", gap:6, marginBottom:6 }}>
              <button onClick={() => setForm(f=>({...f, days:[]}))} style={{
                flex:1, background: form.days.length===0 ? P.green : P.bg,
                color: form.days.length===0 ? "#fff" : P.textMid,
                border:`1px solid ${form.days.length===0 ? P.green : P.border}`,
                borderRadius:8, padding:"5px 4px", fontSize:10, fontWeight:700, cursor:"pointer",
              }}>{isUk ? "Щодня" : "Каждый день"}</button>
              <button onClick={() => setForm(f=>({...f, days:[1,2,3,4,5]}))} style={{
                flex:1, background: JSON.stringify(form.days.slice().sort())===JSON.stringify([1,2,3,4,5]) ? P.green : P.bg,
                color: JSON.stringify(form.days.slice().sort())===JSON.stringify([1,2,3,4,5]) ? "#fff" : P.textMid,
                border:`1px solid ${JSON.stringify(form.days.slice().sort())===JSON.stringify([1,2,3,4,5]) ? P.green : P.border}`,
                borderRadius:8, padding:"5px 4px", fontSize:10, fontWeight:700, cursor:"pointer",
              }}>{isUk ? "Пн–Пт" : "Пн–Пт"}</button>
              <button onClick={() => setForm(f=>({...f, days:[0,6]}))} style={{
                flex:1, background: JSON.stringify(form.days.slice().sort())===JSON.stringify([0,6]) ? P.green : P.bg,
                color: JSON.stringify(form.days.slice().sort())===JSON.stringify([0,6]) ? "#fff" : P.textMid,
                border:`1px solid ${JSON.stringify(form.days.slice().sort())===JSON.stringify([0,6]) ? P.green : P.border}`,
                borderRadius:8, padding:"5px 4px", fontSize:10, fontWeight:700, cursor:"pointer",
              }}>{isUk ? "Вих." : "Вых."}</button>
            </div>
            <div style={{ display:"flex", gap:5 }}>
              {DAYS.map((d, di) => (
                <button key={di} onClick={() => toggleDay(di)} style={{
                  flex:1, background: form.days.includes(di) ? P.green : P.bg,
                  color: form.days.includes(di) ? "#fff" : P.textMid,
                  border:`1px solid ${form.days.includes(di) ? P.green : P.border}`,
                  borderRadius:8, padding:"6px 2px", fontSize:9, fontWeight:700, cursor:"pointer",
                }}>{d}</button>
              ))}
            </div>
            <div style={{ fontSize:10, color:P.textLight, marginTop:4 }}>
              {isUk ? "Нічого не обрано = щодня" : "Ничего не выбрано = каждый день"}
            </div>
          </div>

          {/* Color */}
          <div style={{ marginBottom:12 }}>
            <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:6 }}>{isUk ? "Колір" : "Цвет"}</div>
            <div style={{ display:"flex", gap:6 }}>
              {MED_COLORS.map(c => (
                <button key={c} onClick={() => setForm(f=>({...f,color:c}))} style={{
                  width:28, height:28, borderRadius:"50%", background:c, border:form.color===c ? `3px solid ${P.text}` : "2px solid transparent",
                  cursor:"pointer", transition:"border 0.1s",
                }} />
              ))}
            </div>
          </div>

          <Field label={isUk ? "Нотатки (необов'язково)" : "Примечания (необязательно)"}
            value={form.notes} onChange={v => setForm(f=>({...f,notes:v}))}
            placeholder={isUk ? "Вживати після їди" : "Принимать после еды"} />

          {/* Stock & Course */}
          <div style={{ background:P.sandLight, borderRadius:12, padding:12, marginBottom:12 }}>
            <div style={{ fontSize:12, fontWeight:700, color:P.text, marginBottom:8 }}>
              📦 {isUk ? "Запас та курс (необов'язково)" : "Запас и курс (необязательно)"}
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
              <Field label={isUk ? "Кількість в уп." : "Количество в уп."} type="number" min={0}
                value={form.stock} onChange={v => setForm(f=>({...f,stock:v}))} placeholder="30" />
              <Field label={isUk ? "Нагадати при залишку" : "Напомнить при остатке"} type="number" min={1}
                value={form.refillAt} onChange={v => setForm(f=>({...f,refillAt:v}))} placeholder="5" />
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
              <Field label={isUk ? "Початок курсу" : "Начало курса"} type="date"
                value={form.startDate} onChange={v => setForm(f=>({...f,startDate:v}))} />
              <Field label={isUk ? "Кінець курсу" : "Конец курса"} type="date"
                value={form.endDate} onChange={v => setForm(f=>({...f,endDate:v}))} />
            </div>
          </div>
        </div>

        <div style={{ display:"flex", gap:8, marginTop:8 }}>
          <Btn onClick={() => setShowAdd(false)} outline color={P.textMid} style={{ flex:1 }}>{T.cancel}</Btn>
          <Btn onClick={handleAdd} disabled={!form.name.trim() || !form.dose} style={{ flex:1 }}>
            {isUk ? "Зберегти" : "Сохранить"}
          </Btn>
        </div>
      </Modal>

      {/* Confirm delete */}
      <Modal open={!!confirmDel} onClose={() => setConfirmDel(null)}
        title={isUk ? "Видалити препарат?" : "Удалить препарат?"}>
        <div style={{ fontSize:13, color:P.textMid, marginBottom:16 }}>
          {isUk ? "Всю історію прийому буде збережено" : "Вся история приёма будет сохранена"}
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <Btn onClick={() => setConfirmDel(null)} outline color={P.textMid} style={{ flex:1 }}>{T.no}</Btn>
          <Btn onClick={() => { deleteMedication(confirmDel); setConfirmDel(null); }} color={P.danger} style={{ flex:1 }}>{T.yes}</Btn>
        </div>
      </Modal>
    </div>
  );
}
