import React from 'react';
import { P } from '../constants/index.js';
import { Btn, Modal, Field } from './ui/index.jsx';
import {
  statusColor,
  statusBg,
  evalBP,
  evalPulse,
  evalSleep,
  evalWeight,
  evalTemp,
  evalSpo2,
  evalHrv,
  evalMood,
  calcBMI,
  evalGlucose,
  evalResp,
  evalVo2,
  evalRestPulse,
  stabilityStatus,
  evalAsym,
  evalStepLen
} from '../utils/index.js';

export function TodayModals({
  modal,
  setModal,
  form,
  setForm,
  saveVital,
  norms,
  T,
  isUk,
  todayWater,
  todaySteps
}) {
  return (
    <>
      {/* BP */}
      <Modal open={modal==="bp"} onClose={()=>setModal(null)} title={`❤️ ${T.pressure}`}>
        <Field label={T.systolic}  value={form.sys||""} onChange={v=>setForm(f=>({...f,sys:v}))}  type="number" placeholder="120" min={60}  max={220} />
        <Field label={T.diastolic} value={form.dia||""} onChange={v=>setForm(f=>({...f,dia:v}))}  type="number" placeholder="80"  min={40}  max={140} />
        <Field label={`💗 ${T.pulse}`} value={form.pulse||""} onChange={v=>setForm(f=>({...f,pulse:v}))} type="number" placeholder="70" min={30} max={220} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.sys && form.dia && (() => { const s=evalBP(+form.sys,+form.dia,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm}`:s==="warn"?`⚠️ ${T.attention}`:`🔴 ${T.high}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("bp",{sys:+form.sys,dia:+form.dia,pulse:form.pulse?+form.pulse:undefined,datetime:form.datetime,editId:form.editId})} disabled={!form.sys||!form.dia} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Glucose */}
      <Modal open={modal==="glucose"} onClose={()=>setModal(null)} title={`🩸 ${T.glucose}`}>
        <div style={{ marginBottom:12 }}>
          <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:6 }}>
            {isUk ? "Коли вимірювали?" : "Когда измеряли?"}
          </div>
          <div style={{ display:"flex", gap:8 }}>
            {[
              { v:"fasting",  label:`🌅 ${T.fasting}`,  hint:"3.9–6.1" },
              { v:"postmeal", label:`🍽️ ${T.postmeal}`, hint:"< 7.8" },
            ].map(opt => (
              <button key={opt.v} onClick={()=>setForm(f=>({...f,glucoseCtx:opt.v}))} style={{
                flex:1, background: (form.glucoseCtx||"fasting")===opt.v ? P.green : P.bg,
                color: (form.glucoseCtx||"fasting")===opt.v ? "#fff" : P.textMid,
                border:`1px solid ${(form.glucoseCtx||"fasting")===opt.v ? P.green : P.border}`,
                borderRadius:10, padding:"8px 4px", fontSize:12, fontWeight:700, cursor:"pointer", fontFamily:"inherit",
              }}>
                <div>{opt.label}</div>
                <div style={{ fontSize:9, opacity:0.8, marginTop:2 }}>{opt.hint} ммоль/л</div>
              </button>
            ))}
          </div>
        </div>
        <Field label={`${T.glucose} (${T.glucoseUnit})`} value={form.value||""}
          onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="5.5" min={1} max={35} step={0.1} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalGlucose(+form.value, form.glucoseCtx||"fasting", norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm}`:s==="warn"?`⚠️ ${isUk?"Підвищений":"Повышен"}`:`🔴 ${isUk?"Високий":"Высокий"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("glucose",{value:parseFloat(form.value),glucoseCtx:form.glucoseCtx||"fasting",datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Pulse */}
      <Modal open={modal==="pulse"} onClose={()=>setModal(null)} title={`💗 ${T.pulse}`}>
        <Field label={`${T.pulse} (${T.pulseUnit})`} value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="70" min={30} max={220} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalPulse(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm}`:s==="warn"?`⚠️ ${T.attention}`:`🔴 ${T.high}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("pulse",{value:+form.value,datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Water */}
      <Modal open={modal==="water"} onClose={()=>setModal(null)} title={`💧 ${T.water}`}>
        <div style={{display:"flex",gap:8,marginBottom:12}}>
          {[0.2,0.25,0.3,0.5].map(v=>(
            <button key={v} onClick={()=>setForm(f=>({...f,value:v}))} style={{
              flex:1, background:form.value===v?P.green:P.greenLight, color:form.value===v?"#fff":P.green,
              border:"none", borderRadius:10, padding:"8px 4px", fontSize:11, fontWeight:700, cursor:"pointer",
            }}>{v}л</button>
          ))}
        </div>
        <Field label={`${T.water} (${T.waterUnit})`} value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="0.25" min={0.1} max={2} step={0.05} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        <div style={{background:P.greenLight,borderRadius:10,padding:"8px 12px",fontSize:12,color:P.green,fontWeight:600,marginBottom:12}}>
          💧 {T.today}: {(todayWater+(parseFloat(form.value)||0)).toFixed(2)} / {norms.waterGoal} {T.waterUnit}
        </div>
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("water",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Sleep */}
      <Modal open={modal==="sleep"} onClose={()=>setModal(null)} title={`🌙 ${T.sleep}`}>
        <div style={{display:"flex",gap:8,marginBottom:12}}>
          {[6,7,7.5,8,9].map(v=>(
            <button key={v} onClick={()=>setForm(f=>({...f,value:v}))} style={{
              flex:1, background:form.value===v?(v>=norms.sleepGoal?P.green:P.warn):P.sandLight,
              color:form.value===v?"#fff":P.textMid, border:"none", borderRadius:10,
              padding:"8px 4px", fontSize:11, fontWeight:700, cursor:"pointer",
            }}>{v}{T.hours}</button>
          ))}
        </div>

        <Field label={`${isUk?"Загальна тривалість":"Общая длительность"} (${T.sleepUnit})`}
          value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))}
          type="number" placeholder="7.5" min={0} max={24} step={0.5} />

        <div style={{background:P.sandLight,borderRadius:12,padding:"12px",marginBottom:12}}>
          <div style={{fontSize:11,fontWeight:700,color:P.textMid,marginBottom:10}}>
            {isUk?"🍎 Фази сну (з Apple Health)":"🍎 Фазы сна (из Apple Health)"}
          </div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[
              { key:"sleepDeep",  icon:"🔵", label:isUk?"Глибокий сон":"Глубокий сон",   color:"#5B8DB8", hint:isUk?"норма 1–2 год":"норма 1–2 ч" },
              { key:"sleepCore",  icon:"🟢", label:isUk?"Легкий (Core)":"Легкий (Core)",  color:P.green,   hint:isUk?"норма 3–5 год":"норма 3–5 ч" },
              { key:"sleepRem",   icon:"🟣", label:"REM",                                  color:"#9B7EC8", hint:isUk?"норма 1–2 год":"норма 1–2 ч" },
              { key:"sleepAwake", icon:"🟡", label:isUk?"Прокидання":"Пробуждения",        color:P.warn,    hint:isUk?"норма < 30 хв":"норма < 30 мин" },
            ].map(phase=>(
              <div key={phase.key} style={{background:P.card,borderRadius:10,padding:"8px 10px"}}>
                <div style={{display:"flex",alignItems:"center",gap:4,marginBottom:6}}>
                  <span style={{fontSize:12}}>{phase.icon}</span>
                  <span style={{fontSize:10,fontWeight:700,color:phase.color}}>{phase.label}</span>
                </div>
                <input type="number" value={form[phase.key]||""} placeholder="0.0"
                  min={0} max={12} step={0.1}
                  onChange={e=>setForm(f=>({...f,[phase.key]:e.target.value}))}
                  style={{width:"100%",padding:"6px 8px",borderRadius:8,border:`1.5px solid ${P.border}`,
                    fontSize:14,fontWeight:700,color:phase.color,outline:"none",
                    boxSizing:"border-box",fontFamily:"inherit",textAlign:"center"}} />
                <div style={{fontSize:9,color:P.textLight,marginTop:3,textAlign:"center"}}>{phase.hint}</div>
              </div>
            ))}
          </div>

          {(form.sleepDeep||form.sleepCore||form.sleepRem||form.sleepAwake) && (() => {
            const sum = (+form.sleepDeep||0)+(+form.sleepCore||0)+(+form.sleepRem||0)+(+form.sleepAwake||0);
            const total = parseFloat(form.value)||0;
            const diff = Math.abs(sum - total);
            return sum > 0 ? (
              <div style={{marginTop:8,background:diff>0.3?P.warnLight:P.greenLight,borderRadius:8,
                padding:"6px 10px",fontSize:11,color:diff>0.3?"#C9A020":P.green,fontWeight:600}}>
                {isUk?"Сума фаз":"Сумма фаз"}: {sum.toFixed(1)} {T.hours}
                {diff>0.3 ? ` ⚠️ ${isUk?"різниця з загальним":"разница с общим"}: ${diff.toFixed(1)}${T.hours}` : " ✓"}
              </div>
            ) : null;
          })()}
        </div>

        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />

        {form.value && (() => { const s=evalSleep(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,
            color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm} (≥${norms.sleepGoal} ${T.hours})`:`⚠️ ${T.attention} (${isUk?"ціль":"цель"} ${norms.sleepGoal} ${T.hours})`}
          </div>
        );})()}

        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("sleep",{
            value:parseFloat(form.value),
            sleepDeep:  form.sleepDeep  ? +form.sleepDeep  : undefined,
            sleepCore:  form.sleepCore  ? +form.sleepCore  : undefined,
            sleepRem:   form.sleepRem   ? +form.sleepRem   : undefined,
            sleepAwake: form.sleepAwake ? +form.sleepAwake : undefined,
            datetime:form.datetime,
            editId:form.editId,
          })} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Weight */}
      <Modal open={modal==="weight"} onClose={()=>setModal(null)} title={`⚖️ ${T.weight}`}>
        <Field label={`${T.weight} (кг)`} value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="65" min={30} max={200} step={0.1} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && norms.heightCm ? (() => {
          const bmiVal = calcBMI(+form.value, norms.heightCm);
          const cat = bmiVal < 18.5 ? (isUk?"Недостатня вага":"Недостаточный вес") : bmiVal < 25 ? (isUk?"Норма":"Норма") : bmiVal < 30 ? (isUk?"Надлишкова вага":"Избыточный вес") : (isUk?"Ожиріння":"Ожирение");
          const s = bmiVal < 18.5 || bmiVal >= 30 ? "bad" : bmiVal >= 25 ? "warn" : "ok";
          return <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {T.bmi}: {bmiVal} — {cat}
          </div>;
        })() : form.value && <div style={{background:P.sandLight,borderRadius:10,padding:"8px 12px",fontSize:11,color:P.sand,marginBottom:12}}>
          {isUk?"Додайте зріст у профілі для розрахунку ІМТ":"Добавьте рост в профиле для расчёта ИМТ"}
        </div>}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("weight",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Temp */}
      <Modal open={modal==="temp"} onClose={()=>setModal(null)} title={`🌡️ ${T.temp}`}>
        <div style={{display:"flex",gap:8,marginBottom:12}}>
          {[36.0,36.6,37.0,37.5,38.0].map(v=>(
            <button key={v} onClick={()=>setForm(f=>({...f,value:v}))} style={{
              flex:1, background:form.value===v?statusColor(evalTemp(v,norms)):P.bg,
              color:form.value===v?"#fff":P.textMid, border:`1px solid ${P.border}`,
              borderRadius:10, padding:"8px 2px", fontSize:10, fontWeight:700, cursor:"pointer",
            }}>{v}°</button>
          ))}
        </div>
        <Field label={`${T.temp} (°C)`} value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="36.6" min={34} max={42} step={0.1} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalTemp(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm}`:s==="warn"?`⚠️ ${isUk?"Субфебрилітет":"Субфебрилитет"}`:`🔴 ${isUk?"Гарячка":"Лихорадка"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("temp",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* SpO2 */}
      <Modal open={modal==="spo2"} onClose={()=>setModal(null)} title={`🫁 SpO₂`}>
        <div style={{display:"flex",gap:8,marginBottom:12}}>
          {[92,94,96,97,98,99].map(v=>(
            <button key={v} onClick={()=>setForm(f=>({...f,value:v}))} style={{
              flex:1, background:form.value===v?statusColor(evalSpo2(v,norms)):P.bg,
              color:form.value===v?"#fff":P.textMid, border:`1px solid ${P.border}`,
              borderRadius:10, padding:"8px 2px", fontSize:10, fontWeight:700, cursor:"pointer",
            }}>{v}%</button>
          ))}
        </div>
        <Field label="SpO₂ (%)" value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="97" min={80} max={100} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalSpo2(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm} (≥${norms.spo2Warn||95}%)`:s==="warn"?`⚠️ ${isUk?"Знижений":"Снижен"}`:`🔴 ${isUk?"Критично низький":"Критически низкий"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("spo2",{value:+form.value,datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* HRV */}
      <Modal open={modal==="hrv"} onClose={()=>setModal(null)} title={`📊 ${T.hrv}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "ВСР вимірюється в Apple Watch під час сесії «Дихання» або автоматично вночі. Норма для жінок 50+: 20–50 мс."
            : "ВСР измеряется в Apple Watch во время сессии «Дыхание» или автоматически ночью. Норма для женщин 50+: 20–50 мс."}
        </div>
        <Field label={`${T.hrv} (мс)`} value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="35" min={1} max={200} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalHrv(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm} (≥${norms.hrvMin||20} мс)`:`⚠️ ${isUk?"Знижений — можливий стрес або перевтома":"Снижен — возможен стресс или переутомление"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("hrv",{value:+form.value,datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Steps */}
      <Modal open={modal==="steps"} onClose={()=>setModal(null)} title={`🏃 ${T.steps}`}>
        <div style={{display:"flex",gap:8,marginBottom:12}}>
          {[2000,5000,8000,10000].map(v=>(
            <button key={v} onClick={()=>setForm(f=>({...f,value:v}))} style={{
              flex:1, background:form.value===v?P.green:P.bg, color:form.value===v?"#fff":P.textMid,
              border:`1px solid ${P.border}`, borderRadius:10, padding:"8px 4px", fontSize:10, fontWeight:700, cursor:"pointer",
            }}>{v>=1000?`${v/1000}k`:v}</button>
          ))}
        </div>
        <Field label={T.steps} value={form.value||""} onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="8000" min={0} max={50000} step={100} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        <div style={{background:P.greenLight,borderRadius:10,padding:"8px 12px",fontSize:12,color:P.green,fontWeight:600,marginBottom:12}}>
          🏃 {T.today}: {(parseInt(form.value) || todaySteps).toLocaleString()} / {norms.stepsGoal?.toLocaleString()}
        </div>
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("steps",{value:+form.value,datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Mood */}
      <Modal open={modal==="mood"} onClose={()=>setModal(null)} title={`😊 ${T.mood}`}>
        <div style={{marginBottom:12}}>
          <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:8}}>{isUk?"Оцініть своє самопочуття від 1 до 10":"Оцените своё самочувствие от 1 до 10"}</div>
          <div style={{display:"flex",gap:4}}>
            {[1,2,3,4,5,6,7,8,9,10].map(v=>{
              const s = evalMood(v);
              return (
                <button key={v} onClick={()=>setForm(f=>({...f,value:v}))} style={{
                  flex:1, background:form.value===v?statusColor(s):statusBg(s),
                  color:form.value===v?"#fff":statusColor(s),
                  border:`1px solid ${form.value===v?statusColor(s):P.border}`,
                  borderRadius:8, padding:"10px 0", fontSize:13, fontWeight:800, cursor:"pointer",
                }}>{v}</button>
              );
            })}
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:9,color:P.textLight,marginTop:4}}>
            <span>{isUk?"Дуже погано":"Очень плохо"}</span>
            <span>{isUk?"Відмінно":"Отлично"}</span>
          </div>
        </div>
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("mood",{value:form.value,datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Resp */}
      <Modal open={modal==="resp"} onClose={()=>setModal(null)} title={`🌬️ ${T.resp}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "Apple Watch вимірює частоту дихання уві сні. Health → Дихання → Частота дихання уві сні. Норма: 12–20 вд/хв."
            : "Apple Watch измеряет частоту дыхания во сне. Health → Дыхание → Частота дыхания во сне. Норма: 12–20 вд/мин."}
        </div>
        <Field label={`${T.resp} (${T.respUnit})`} value={form.value||""}
          onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="14" min={4} max={40} step={0.5} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalResp(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm} (12–20)`:s==="warn"?`⚠️ ${T.attention}`:`🔴 ${isUk?"Поза нормою":"Вне нормы"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("resp",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* VO2max */}
      <Modal open={modal==="vo2"} onClose={()=>setModal(null)} title={`🫀 ${T.vo2}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "Apple Watch розраховує VO₂max. Health → Кардіовитривалість. Показник стану серця — змінюється повільно (раз на 1–2 тижні)."
            : "Apple Watch рассчитывает VO₂max. Health → Кардиовыносливость. Показатель состояния сердца — меняется медленно (раз в 1–2 недели)."}
        </div>
        <Field label={`${T.vo2} (${T.vo2Unit})`} value={form.value||""}
          onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="22" min={5} max={70} step={0.1} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalVo2(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${isUk?"Добра форма":"Хорошая форма"}`:s==="warn"?`⚠️ ${isUk?"Помірна":"Умеренная"}`:`🔴 ${isUk?"Низька":"Низкая"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("vo2",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Resting pulse */}
      <Modal open={modal==="restpulse"} onClose={()=>setModal(null)} title={`💤 ${T.restPulse}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "Health → Серцевий ритм у спокої. Чим нижчий — тим краще. Норма 50–75 уд/хв."
            : "Health → Сердечный ритм в покое. Чем ниже — тем лучше. Норма 50–75 уд/мин."}
        </div>
        <Field label={`${T.restPulse} (${T.restPulseUnit})`} value={form.value||""}
          onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="62" min={30} max={120} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalRestPulse(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm}`:s==="warn"?`⚠️ ${isUk?"Підвищений":"Повышен"}`:`🔴 ${isUk?"Високий":"Высокий"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("restpulse",{value:+form.value,datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Walking stability */}
      <Modal open={modal==="stability"} onClose={()=>setModal(null)} title={`🚶 ${T.stability}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "Health → Стійкість при ходьбі. Оцінка ризику падінь. Вносьте раз на тиждень."
            : "Health → Устойчивость при ходьбе. Оценка риска падений. Вносите раз в неделю."}
        </div>
        <div style={{ marginBottom:12 }}>
          <div style={{ fontSize:11, fontWeight:600, color:P.textMid, marginBottom:6 }}>{isUk?"Оцінка":"Оценка"}</div>
          <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
            {[
              { v:"ok",      label:T.stabOk,      color:P.green,  icon:"🟢" },
              { v:"low",     label:T.stabLow,     color:P.warn,   icon:"🟡" },
              { v:"verylow", label:T.stabVeryLow, color:P.danger, icon:"🔴" },
            ].map(opt => (
              <button key={opt.v} onClick={()=>setForm(f=>({...f,stabValue:opt.v}))} style={{
                display:"flex", alignItems:"center", gap:10,
                background: form.stabValue===opt.v ? statusBg(stabilityStatus(opt.v)) : P.bg,
                color: form.stabValue===opt.v ? opt.color : P.textMid,
                border:`1.5px solid ${form.stabValue===opt.v ? opt.color : P.border}`,
                borderRadius:12, padding:"12px 14px", fontSize:14, fontWeight:700,
                cursor:"pointer", fontFamily:"inherit", textAlign:"left",
              }}><span style={{fontSize:18}}>{opt.icon}</span>{opt.label}</button>
            ))}
          </div>
        </div>
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("stability",{stabValue:form.stabValue,value:0,datetime:form.datetime,editId:form.editId})} disabled={!form.stabValue} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Walking asymmetry */}
      <Modal open={modal==="asym"} onClose={()=>setModal(null)} title={`🦶 ${T.asym}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "Health → Асиметрія ходи. Показує наскільки нерівномірні кроки лівою/правою ногою. Норма до 4%. Важлива динаміка — зростання може вказувати на біль або проблему суглоба."
            : "Health → Асимметрия ходьбы. Показывает насколько неравномерны шаги левой/правой ногой. Норма до 4%. Важна динамика — рост может указывать на боль или проблему сустава."}
        </div>
        <Field label={`${T.asym} (${T.asymUnit})`} value={form.value||""}
          onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="2.5" min={0} max={50} step={0.1} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalAsym(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${T.norm} (≤${norms.asymWarn||4}%)`:s==="warn"?`⚠️ ${isUk?"Підвищена":"Повышена"}`:`🔴 ${isUk?"Висока":"Высокая"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("asym",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>

      {/* Step length */}
      <Modal open={modal==="steplen"} onClose={()=>setModal(null)} title={`📏 ${T.stepLen}`}>
        <div style={{background:P.sandLight,borderRadius:10,padding:"10px 12px",fontSize:11,color:P.textMid,marginBottom:12,lineHeight:1.5}}>
          {isUk
            ? "Health → Довжина кроку. Значення приблизне — головне спостерігати динаміку. Скорочення кроку у літніх може свідчити про слабкість м'язів, біль або обережність при ходьбі."
            : "Health → Длина шага. Значение приблизительное — главное наблюдать динамику. Укорочение шага у пожилых может говорить о слабости мышц, боли или осторожности при ходьбе."}
        </div>
        <Field label={`${T.stepLen} (${T.stepLenUnit})`} value={form.value||""}
          onChange={v=>setForm(f=>({...f,value:v}))} type="number" placeholder="67" min={20} max={120} />
        <Field label={T.date} value={form.datetime||""} onChange={v=>setForm(f=>({...f,datetime:v}))} type="datetime-local" />
        {form.value && (() => { const s=evalStepLen(+form.value,norms); return (
          <div style={{background:statusBg(s),borderRadius:10,padding:"8px 12px",fontSize:12,color:statusColor(s),fontWeight:600,marginBottom:12}}>
            {s==="ok"?`✅ ${isUk?"Норма":"Норма"}`:s==="warn"?`⚠️ ${isUk?"Дещо вкорочений":"Несколько укорочен"}`:`🔴 ${isUk?"Вкорочений":"Укорочен"}`}
          </div>
        );})()}
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setModal(null)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
          <Btn onClick={()=>saveVital("steplen",{value:parseFloat(form.value),datetime:form.datetime,editId:form.editId})} disabled={!form.value} style={{flex:1}}>{form.editId ? T.save : T.addEntry}</Btn>
        </div>
      </Modal>
    </>
  );
}
