import React from 'react';
import { P } from '../../constants/index.js';
import { Btn, Modal, Field } from '../ui/index.jsx';

export function RecordAddModals({
  showAdd,
  setShowAdd,
  tab,
  isUk,
  T,
  LAB_CATS,
  LAB_TEMPLATES,
  DOC_TYPES,
  IMG_TYPES,
  labForm,
  setLabForm,
  addLabRow,
  removeLabRow,
  updateLabRow,
  applyTemplate,
  handleSaveLab,
  scanningLab,
  handleScanLabPhoto,
  docForm,
  setDocForm,
  handleDocFile,
  handleSaveDoc,
  imgForm,
  setImgForm,
  handleImgFile,
  handleSaveImg,
  symptomForm,
  setSymptomForm,
  handleSaveSymptom,
  uploading,
  startVoiceDoc,
  stopVoiceDoc,
  isListeningDoc,
  isProcessingDoc,
  startVoiceImg,
  stopVoiceImg,
  isListeningImg,
  isProcessingImg,
  startVoiceSymptom,
  stopVoiceSymptom,
  isListeningSymptom,
  isProcessingSymptom,
}) {
  const SYMPTOM_TAGS = isUk
    ? ["Головний біль", "Запаморочення", "Слабкість", "Біль у грудях", "Нудота", "Безсоння", "Добре самопочуття"]
    : ["Головная боль", "Головокружение", "Слабость", "Боль в груди", "Тошнота", "Бессонница", "Хорошее самочувствие"];

  return (
    <Modal open={showAdd} onClose={()=>setShowAdd(false)}
      title={
        tab==="lab" ? (isUk ? "🩸 Новий аналіз" : "🩸 Новый анализ") :
        tab==="doc" ? (isUk ? "👨‍⚕️ Новий запис лікаря" : "👨‍⚕️ Новая запись врача") :
        tab==="symptom" ? (isUk ? "📝 Новий запис у щоденник" : "📝 Новая запись в дневник") :
        (isUk ? "🔬 Нове обстеження" : "🔬 Новое обследование")
      }>

      {/* ── LAB FORM ── */}
      {tab==="lab" && (
        <div style={{maxHeight:"72vh",overflowY:"auto"}}>
          <div style={{marginBottom:12}}>
            <label style={{
              display:"flex", alignItems:"center", justifyContent:"center", gap:8,
              width:"100%", background: scanningLab ? P.greenLight : P.green,
              color: scanningLab ? P.green : "#fff",
              border:`1.5px solid ${P.green}`, borderRadius:12, padding:"11px 14px",
              fontSize:13, fontWeight:700, cursor: scanningLab ? "wait" : "pointer",
              boxSizing:"border-box", fontFamily:"inherit",
            }}>
              <span>{scanningLab ? "⏳" : "📸"}</span>
              <span>
                {scanningLab
                  ? (isUk ? "AI розпізнає бланк аналізів..." : "AI распознаёт бланк анализов...")
                  : (isUk ? "Сканувати бланк по фото (AI)" : "Сканировать бланк по фото (AI)")}
              </span>
              <input
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleScanLabPhoto}
                disabled={scanningLab}
                style={{display:"none"}}
              />
            </label>
          </div>

          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>
              {isUk ? "⚡ Швидкий шаблон:" : "⚡ Быстрый шаблон:"}
            </div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {Object.entries(LAB_TEMPLATES).map(([key, tpl])=>(
                <button key={key} onClick={()=>applyTemplate(key)} style={{
                  background:P.sandLight,color:P.sand,border:`1px solid ${P.sand}`,
                  borderRadius:8,padding:"4px 10px",fontSize:11,fontWeight:600,cursor:"pointer",
                }}>
                  {isUk ? tpl.nameUk : tpl.nameRu}
                </button>
              ))}
            </div>
          </div>

          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>
              {isUk ? "Категорія" : "Категория"}
            </div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {LAB_CATS.map(c=>(
                <button key={c} onClick={()=>setLabForm(f=>({...f,category:c,customCategory:""}))} style={{
                  background:labForm.category===c&&!labForm.customCategory?P.rose:P.bg,
                  color:labForm.category===c&&!labForm.customCategory?"#fff":P.textMid,
                  border:`1px solid ${labForm.category===c&&!labForm.customCategory?P.rose:P.border}`,
                  borderRadius:8,padding:"5px 10px",fontSize:11,fontWeight:600,cursor:"pointer",
                }}>{c}</button>
              ))}
            </div>
          </div>

          <Field label={isUk?"Або своя категорія":"Или своя категория"}
            value={labForm.customCategory} onChange={v=>setLabForm(f=>({...f,customCategory:v}))}
            placeholder={isUk?"Наприклад: Вітаміни":"Например: Витамины"} />
          <Field label={isUk?"Дата аналізу":"Дата анализа"}
            value={labForm.date} onChange={v=>setLabForm(f=>({...f,date:v}))} type="date" />

          {/* Rows */}
          <div style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
              <div style={{fontSize:11,fontWeight:600,color:P.textMid}}>{isUk?"Показники":"Показатели"}</div>
              <button onClick={addLabRow} style={{
                background:"none",border:"none",color:P.green,fontSize:11,fontWeight:700,cursor:"pointer",fontFamily:"inherit"
              }}>+ {isUk?"Додати показник":"Добавить показатель"}</button>
            </div>

            {labForm.rows.map((r,i)=>(
              <div key={i} style={{background:P.card,borderRadius:10,padding:"8px 10px",marginBottom:8,border:`1px solid ${P.border}`}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:6}}>
                  <input value={r.name} onChange={e=>updateLabRow(i,"name",e.target.value)}
                    placeholder={isUk?"Назва (напр. Гемоглобін)":"Название (напр. Гемоглобин)"}
                    style={{fontSize:12,fontWeight:700,color:P.text,border:"none",background:"transparent",outline:"none",flex:1,fontFamily:"inherit"}} />
                  <button onClick={()=>removeLabRow(i)} style={{background:"none",border:"none",cursor:"pointer",color:P.textLight,fontSize:14}}>✕</button>
                </div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:6}}>
                  <div>
                    <div style={{fontSize:9,color:P.textLight,marginBottom:2}}>{isUk?"Значення":"Значение"}</div>
                    <input value={r.current} onChange={e=>updateLabRow(i,"current",e.target.value)}
                      placeholder="135"
                      style={{width:"100%",padding:"6px 8px",borderRadius:6,border:`1px solid ${P.border}`,fontSize:12,fontWeight:700,color:P.text,outline:"none",boxSizing:"border-box",fontFamily:"inherit"}} />
                  </div>
                  <div>
                    <div style={{fontSize:9,color:P.textLight,marginBottom:2}}>{isUk?"Референс":"Референс"}</div>
                    <input value={r.ref} onChange={e=>updateLabRow(i,"ref",e.target.value)}
                      placeholder="120–160"
                      style={{width:"100%",padding:"6px 8px",borderRadius:6,border:`1px solid ${P.border}`,fontSize:12,color:P.textMid,outline:"none",boxSizing:"border-box",fontFamily:"inherit"}} />
                  </div>
                  <div>
                    <div style={{fontSize:9,color:P.textLight,marginBottom:2}}>{isUk?"Одиниця":"Единица"}</div>
                    <input value={r.unit} onChange={e=>updateLabRow(i,"unit",e.target.value)}
                      placeholder="г/л"
                      style={{width:"100%",padding:"6px 8px",borderRadius:6,border:`1px solid ${P.border}`,fontSize:12,color:P.textMid,outline:"none",boxSizing:"border-box",fontFamily:"inherit"}} />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div style={{display:"flex",gap:8}}>
            <Btn onClick={()=>setShowAdd(false)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
            <Btn onClick={handleSaveLab} disabled={!labForm.category&&!labForm.customCategory.trim()} style={{flex:1}}>
              {isUk?"Зберегти":"Сохранить"}
            </Btn>
          </div>
        </div>
      )}

      {/* ── DOCTOR FORM ── */}
      {tab==="doc" && (
        <div style={{maxHeight:"72vh",overflowY:"auto"}}>
          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>{isUk?"Спеціальність":"Специальность"}</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {DOC_TYPES.map(s=>(
                <button key={s} onClick={()=>setDocForm(f=>({...f,specialty:s}))} style={{
                  background:docForm.specialty===s?P.sand:P.bg,
                  color:docForm.specialty===s?"#fff":P.textMid,
                  border:`1px solid ${docForm.specialty===s?P.sand:P.border}`,
                  borderRadius:8,padding:"5px 10px",fontSize:11,fontWeight:600,cursor:"pointer",
                }}>{s}</button>
              ))}
            </div>
          </div>
          <Field label={isUk?"ПІБ лікаря / Клініка":"ФИО врача / Клиника"}
            value={docForm.doctor} onChange={v=>setDocForm(f=>({...f,doctor:v}))}
            placeholder={isUk?"Др. Ковальчук, Добробут":"Др. Ковальчук, Добробут"} />
          <Field label={isUk?"Дата візиту":"Дата визита"}
            value={docForm.date} onChange={v=>setDocForm(f=>({...f,date:v}))} type="date" />
          <div style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
              <div style={{fontSize:11,fontWeight:600,color:P.textMid}}>{isUk?"Заключення / Призначення":"Заключение / Назначения"}</div>
              <Btn outline={true} color={isListeningDoc ? P.danger : P.green} 
                   onClick={isListeningDoc ? stopVoiceDoc : startVoiceDoc}
                   disabled={isProcessingDoc}
                   style={{padding:"4px 8px", fontSize:11, background:isListeningDoc ? P.dangerLight : P.greenLight}}>
                {isListeningDoc ? (isUk ? "⏹ СТОП" : "⏹ СТОП") : isProcessingDoc ? "⏳" : (isUk ? "🎙️ Диктувати" : "🎙️ Диктовать")}
              </Btn>
            </div>
            <textarea value={docForm.text} onChange={e=>setDocForm(f=>({...f,text:e.target.value}))}
              placeholder={isProcessingDoc ? (isUk?"Аналізую та виправляю текст...":"Анализирую и исправляю текст...") : (isUk?"Діагноз, рекомендації, призначені ліки...":"Диагноз, рекомендации, назначенные лекарства...")}
              rows={5}
              style={{width:"100%",padding:"10px 12px",borderRadius:12,border:`1.5px solid ${P.border}`,
                background:P.card,fontSize:12,color:P.text,outline:"none",resize:"vertical",
                boxSizing:"border-box",fontFamily:"inherit",lineHeight:1.6}} 
              disabled={isProcessingDoc || isListeningDoc} />
          </div>

          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>{isUk?"Файли / Фото":"Файлы / Фото"}</div>
            <label style={{
              display:"block",width:"100%",background: uploading ? P.sandLight : P.bg,
              border:`1.5px dashed ${P.border}`,borderRadius:10,padding:"10px",
              fontSize:11,color:P.textMid,cursor:uploading?"not-allowed":"pointer",
              textAlign:"center",boxSizing:"border-box",
            }}>
              {uploading ? `⏳ ${isUk?"Завантаження...":"Загрузка..."}` : `📎 ${isUk?"Додати файл або фото":"Добавить файл или фото"}`}
              <input type="file" multiple accept="image/*,.pdf" onChange={handleDocFile}
                disabled={uploading} style={{display:"none"}} />
            </label>
            {docForm.files.length>0 && (
              <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:8}}>
                {docForm.files.map((f,i)=>{
                  const src = f.url || f.data;
                  const isImg = f.url ? /\.(jpg|jpeg|png|gif|webp)$/i.test(f.url) : f.data?.startsWith("data:image");
                  return isImg ? (
                    <div key={i} style={{position:"relative"}}>
                      <img src={src} alt={f.name}
                        style={{width:56,height:56,objectFit:"cover",borderRadius:8,border:`1px solid ${P.border}`}} />
                      <button onClick={()=>setDocForm(ff=>({...ff,files:ff.files.filter((_,idx)=>idx!==i)}))}
                        style={{position:"absolute",top:-4,right:-4,width:16,height:16,borderRadius:"50%",background:P.danger,color:"#fff",border:"none",cursor:"pointer",fontSize:9}}>✕</button>
                    </div>
                  ) : (
                    <div key={i} style={{background:P.sandLight,borderRadius:8,padding:"4px 10px",fontSize:10,color:P.sand,display:"flex",alignItems:"center",gap:6}}>
                      📎 {f.name}
                      <button onClick={()=>setDocForm(ff=>({...ff,files:ff.files.filter((_,idx)=>idx!==i)}))}
                        style={{background:"none",border:"none",cursor:"pointer",color:P.danger,fontSize:11}}>✕</button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          <div style={{display:"flex",gap:8}}>
            <Btn onClick={()=>setShowAdd(false)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
            <Btn onClick={handleSaveDoc} disabled={!docForm.specialty||!docForm.text.trim()} style={{flex:1}}>
              {isUk?"Зберегти":"Сохранить"}
            </Btn>
          </div>
        </div>
      )}

      {/* ── IMAGING FORM ── */}
      {tab==="img" && (
        <div style={{maxHeight:"72vh",overflowY:"auto"}}>
          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>{isUk?"Тип обстеження":"Тип обследования"}</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {IMG_TYPES.map(t=>(
                <button key={t} onClick={()=>setImgForm(f=>({...f,imgType:t}))} style={{
                  background:imgForm.imgType===t?P.green:P.bg,
                  color:imgForm.imgType===t?"#fff":P.textMid,
                  border:`1px solid ${imgForm.imgType===t?P.green:P.border}`,
                  borderRadius:8,padding:"5px 10px",fontSize:11,fontWeight:600,cursor:"pointer",
                }}>{t}</button>
              ))}
            </div>
          </div>
          <Field label={isUk?"Ділянка тіла / орган":"Область тела / орган"}
            value={imgForm.bodyPart} onChange={v=>setImgForm(f=>({...f,bodyPart:v}))}
            placeholder={isUk?"Колінний суглоб":"Коленный сустав"} />
          <Field label={isUk?"Дата":"Дата"}
            value={imgForm.date} onChange={v=>setImgForm(f=>({...f,date:v}))} type="date" />
          <div style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
              <div style={{fontSize:11,fontWeight:600,color:P.textMid}}>{isUk?"Опис / висновок":"Описание / заключение"}</div>
              <Btn outline={true} color={isListeningImg ? P.danger : P.green} 
                   onClick={isListeningImg ? stopVoiceImg : startVoiceImg}
                   disabled={isProcessingImg}
                   style={{padding:"4px 8px", fontSize:11, background:isListeningImg ? P.dangerLight : P.greenLight}}>
                {isListeningImg ? "⏹ СТОП" : isProcessingImg ? "⏳" : (isUk ? "🎙️ Диктувати" : "🎙️ Диктовать")}
              </Btn>
            </div>
            <textarea value={imgForm.description} onChange={e=>setImgForm(f=>({...f,description:e.target.value}))}
              placeholder={isProcessingImg ? (isUk?"Аналізую та виправляю текст...":"Анализирую и исправляю текст...") : (isUk?"Введіть опис або вставте текст висновку...":"Введите описание или вставьте текст заключения...")}
              rows={4}
              style={{width:"100%",padding:"10px 12px",borderRadius:12,border:`1.5px solid ${P.border}`,
                background:P.card,fontSize:12,color:P.text,outline:"none",resize:"vertical",
                boxSizing:"border-box",fontFamily:"inherit",lineHeight:1.6}} 
              disabled={isProcessingImg || isListeningImg} />
          </div>

          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>{isUk?"Знімки / скани":"Снимки / сканы"}</div>
            <label style={{
              display:"block",width:"100%",background: uploading ? P.sandLight : P.bg,
              border:`1.5px dashed ${P.border}`,borderRadius:10,padding:"10px",
              fontSize:11,color:P.textMid,cursor:uploading?"not-allowed":"pointer",
              textAlign:"center",boxSizing:"border-box",
            }}>
              {uploading ? `⏳ ${isUk?"Завантаження...":"Загрузка..."}` : `🖼 ${isUk?"Додати знімки або скани":"Добавить снимки или сканы"}`}
              <input type="file" multiple accept="image/*,.pdf" onChange={handleImgFile}
                disabled={uploading} style={{display:"none"}} />
            </label>
            {imgForm.images.length>0 && (
              <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:8}}>
                {imgForm.images.map((img,i)=>{
                  const src = img.url || img.data;
                  return (
                    <div key={i} style={{position:"relative"}}>
                      <img src={src} alt={img.name}
                        style={{width:64,height:64,objectFit:"cover",borderRadius:8,border:`1px solid ${P.border}`}} />
                      <button onClick={()=>setImgForm(f=>({...f,images:f.images.filter((_,idx)=>idx!==i)}))}
                        style={{position:"absolute",top:-4,right:-4,width:16,height:16,borderRadius:"50%",background:P.danger,color:"#fff",border:"none",cursor:"pointer",fontSize:9}}>✕</button>
                    </div>
                  );
                })}
              </div>
            )}
            <div style={{fontSize:10,color:P.textLight,marginTop:6}}>
              {isUk?"✅ Знімки зберігаються в хмарі Supabase Storage":"✅ Снимки хранятся в облаке Supabase Storage"}
            </div>
          </div>
          <div style={{display:"flex",gap:8}}>
            <Btn onClick={()=>setShowAdd(false)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
            <Btn onClick={handleSaveImg} disabled={!imgForm.bodyPart.trim()} style={{flex:1}}>
              {isUk?"Зберегти":"Сохранить"}
            </Btn>
          </div>
        </div>
      )}

      {/* ── SYMPTOM / DIARY FORM ── */}
      {tab==="symptom" && (
        <div style={{maxHeight:"72vh",overflowY:"auto"}}>
          <Field label={isUk?"Дата":"Дата"}
            value={symptomForm.date} onChange={v=>setSymptomForm(f=>({...f,date:v}))} type="date" />

          <div style={{marginBottom:12}}>
            <div style={{fontSize:11,fontWeight:600,color:P.textMid,marginBottom:6}}>
              {isUk ? "Швидкий вибір:" : "Быстрый выбор:"}
            </div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
              {SYMPTOM_TAGS.map(tag => (
                <button key={tag} type="button" onClick={() => setSymptomForm(f => ({
                  ...f,
                  text: f.text ? `${f.text.trim()}, ${tag.toLowerCase()}` : tag,
                }))} style={{
                  background:P.bg, color:P.textMid, border:`1px solid ${P.border}`,
                  borderRadius:8, padding:"5px 10px", fontSize:11, fontWeight:600, cursor:"pointer", fontFamily:"inherit",
                }}>+ {tag}</button>
              ))}
            </div>
          </div>

          <div style={{marginBottom:12}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:4}}>
              <div style={{fontSize:11,fontWeight:600,color:P.textMid}}>{isUk?"Самопочуття / скарги":"Самочувствие / жалобы"}</div>
              <Btn outline={true} color={isListeningSymptom ? P.danger : P.green}
                   onClick={isListeningSymptom ? stopVoiceSymptom : startVoiceSymptom}
                   disabled={isProcessingSymptom}
                   style={{padding:"4px 8px", fontSize:11, background:isListeningSymptom ? P.dangerLight : P.greenLight}}>
                {isListeningSymptom ? "⏹ СТОП" : isProcessingSymptom ? "⏳" : (isUk ? "🎙️ Диктувати" : "🎙️ Диктовать")}
              </Btn>
            </div>
            <textarea value={symptomForm.text} onChange={e=>setSymptomForm(f=>({...f,text:e.target.value}))}
              placeholder={isProcessingSymptom ? (isUk?"Аналізую та виправляю текст...":"Анализирую и исправляю текст...") : (isUk?"Опишіть самопочуття, тиск, симптоми або нотатку для лікаря...":"Опишите самочувствие, симптомы или заметку для врача...")}
              rows={4}
              style={{width:"100%",padding:"10px 12px",borderRadius:12,border:`1.5px solid ${P.border}`,
                background:P.card,fontSize:13,color:P.text,outline:"none",resize:"vertical",
                boxSizing:"border-box",fontFamily:"inherit",lineHeight:1.6}}
              disabled={isProcessingSymptom || isListeningSymptom} />
          </div>

          <div style={{display:"flex",gap:8}}>
            <Btn onClick={()=>setShowAdd(false)} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
            <Btn onClick={handleSaveSymptom} disabled={!symptomForm.text.trim()} style={{flex:1}}>
              {isUk?"Зберегти":"Сохранить"}
            </Btn>
          </div>
        </div>
      )}
    </Modal>
  );
}
