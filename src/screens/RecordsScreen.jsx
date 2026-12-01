import React, { useState, useRef, useEffect } from 'react';
import { P, LANGS } from '../constants/index.js';
import { Card, Btn, Badge, Modal } from '../components/ui/index.jsx';
import { fmtDate, statusColor, todayStr } from '../utils/index.js';
import { useApp } from '../contexts/AppContext.jsx';
import { EmptyChart } from './TrendsScreen.jsx';

// Decomposed modular components & constants
import {
  LAB_CATEGORIES_UK,
  LAB_CATEGORIES_RU,
  LAB_TEMPLATES,
  DOC_TYPES_UK,
  DOC_TYPES_RU,
  IMG_TYPES_UK,
  IMG_TYPES_RU,
  uploadToStorage,
  getFileUrl,
} from '../components/records/recordsConstants.js';
import { LabDynamics } from '../components/records/LabDynamics.jsx';
import { MedTimeline } from '../components/records/MedTimeline.jsx';
import { RecordAddModals } from '../components/records/RecordAddModals.jsx';
import { StorageThumb, StorageFileChip } from '../components/records/StorageMedia.jsx';
import { startAudioRecording } from '../utils/audioRecorder.js';
import { transcribeMedicalAudio, parseLabPhoto } from '../services/gemini.js';

const compressImageToBase64 = (file, maxDim = 1600) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        const ratio = Math.min(maxDim / width, maxDim / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      resolve(dataUrl.split(",")[1]);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не вдалося прочитати зображення"));
    };
    img.src = url;
  });

export { LabDynamics, MedTimeline, getFileUrl };

export function RecordsScreen() {
  const { T, lang, currentProfile, medRecords, addMedRecord, updateMedRecord, deleteMedRecord } = useApp();
  const isUk = T === LANGS.uk;
  const LAB_CATS  = isUk ? LAB_CATEGORIES_UK : LAB_CATEGORIES_RU;
  const DOC_TYPES = isUk ? DOC_TYPES_UK      : DOC_TYPES_RU;
  const IMG_TYPES = isUk ? IMG_TYPES_UK      : IMG_TYPES_RU;

  const [tab, setTab]               = useState("timeline");
  const [openId, setOpenId]         = useState(null);
  const [showAdd, setShowAdd]       = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [imgPreview, setImgPreview] = useState(null);
  const [uploading, setUploading]   = useState(false);
  const [scanningLab, setScanningLab] = useState(false);
  const [labView, setLabView]       = useState("records");

  const [isListeningDoc, setIsListeningDoc] = useState(false);
  const [isProcessingDoc, setIsProcessingDoc] = useState(false);
  const [isListeningImg, setIsListeningImg] = useState(false);
  const [isProcessingImg, setIsProcessingImg] = useState(false);
  const [isListeningSymptom, setIsListeningSymptom] = useState(false);
  const [isProcessingSymptom, setIsProcessingSymptom] = useState(false);
  const recorderRef = useRef(null);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel?.();
    };
  }, []);

  const stopAndTranscribe = async (kind) => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    if (kind === "doc") setIsListeningDoc(false);
    else if (kind === "img") setIsListeningImg(false);
    else setIsListeningSymptom(false);

    if (!rec) return;

    const setProc = kind === "doc" ? setIsProcessingDoc : kind === "img" ? setIsProcessingImg : setIsProcessingSymptom;
    setProc(true);
    try {
      const { base64, mimeType } = await rec.stop();
      if (!base64) return;
      const formatted = await transcribeMedicalAudio(base64, mimeType, kind, lang);
      if (kind === "doc") {
        setDocForm(f => ({ ...f, text: f.text ? f.text + "\n" + formatted : formatted }));
      } else if (kind === "img") {
        setImgForm(f => ({ ...f, description: f.description ? f.description + "\n" + formatted : formatted }));
      } else {
        setSymptomForm(f => ({ ...f, text: f.text ? f.text + "\n" + formatted : formatted }));
      }
    } catch (err) {
      console.error("Audio dictation error:", err);
      alert((isUk ? "Помилка розпізнавання: " : "Ошибка распознавания: ") + err.message);
    } finally {
      setProc(false);
    }
  };

  const startVoiceFor = async (kind) => {
    if (recorderRef.current) {
      await stopAndTranscribe(kind);
      return;
    }
    try {
      const ctrl = await startAudioRecording();
      recorderRef.current = ctrl;
      if (kind === "doc") setIsListeningDoc(true);
      else if (kind === "img") setIsListeningImg(true);
      else setIsListeningSymptom(true);
    } catch (err) {
      console.error("Mic start error:", err);
      if (err.message === "NO_MEDIA_DEVICES") {
        alert(isUk ? "Ваш браузер не підтримує запис аудіо." : "Ваш браузер не поддерживает запись аудио.");
      } else {
        alert(isUk ? "Будь ласка, дозвольте доступ до мікрофона." : "Пожалуйста, разрешите доступ к микрофону.");
      }
    }
  };

  const startVoiceDoc = () => startVoiceFor("doc");
  const stopVoiceDoc = () => stopAndTranscribe("doc");
  const startVoiceImg = () => startVoiceFor("img");
  const stopVoiceImg = () => stopAndTranscribe("img");
  const startVoiceSymptom = () => startVoiceFor("symptom");
  const stopVoiceSymptom = () => stopAndTranscribe("symptom");

  const myRec = (type) => medRecords
    .filter(r => r.profileId === currentProfile.id && r.type === type)
    .sort((a,b) => b.date.localeCompare(a.date));

  const emptyLab = { type:"lab", category: "", customCategory:"", date: todayStr(), rows:[] };
  const emptyRow = { name:"", current:"", ref:"", unit:"", status:"ok" };
  const [labForm, setLabForm] = useState(emptyLab);
  const [editingRows, setEditingRows] = useState({});
  const labSaveTimersRef = useRef({});

  useEffect(() => {
    return () => {
      Object.values(labSaveTimersRef.current).forEach(clearTimeout);
    };
  }, []);

  const addLabRow    = () => setLabForm(f=>({...f, rows:[...f.rows, {...emptyRow}]}));
  const removeLabRow = (i) => setLabForm(f=>({...f, rows:f.rows.filter((_,idx)=>idx!==i)}));
  const updateLabRow = (i, field, val) => setLabForm(f=>({ ...f, rows: f.rows.map((r,idx)=> idx===i ? {...r,[field]:val} : r) }));
  
  const saveLabRow = (recId, i, field, val) => {
    const rec = medRecords.find(r=>r.id===recId);
    if (!rec) return;
    const baseRows = editingRows[recId] || rec.rows || [];
    const rows = baseRows.map((r,idx)=>idx===i?{...r,[field]:val}:r);
    setEditingRows(prev => ({ ...prev, [recId]: rows }));
    if (field === "status") {
      clearTimeout(labSaveTimersRef.current[recId]);
      updateMedRecord(recId, { rows });
      return;
    }
    clearTimeout(labSaveTimersRef.current[recId]);
    labSaveTimersRef.current[recId] = setTimeout(() => {
      updateMedRecord(recId, { rows });
    }, 500);
  };
  const addRowToExisting = (recId) => {
    const rec = medRecords.find(r=>r.id===recId);
    if (!rec) return;
    const baseRows = editingRows[recId] || rec.rows || [];
    const nextRows = [...baseRows, {...emptyRow}];
    setEditingRows(prev => ({ ...prev, [recId]: nextRows }));
    updateMedRecord(recId, {rows: nextRows});
  };
  const removeRowFromExisting = (recId, i) => {
    const rec = medRecords.find(r=>r.id===recId);
    if (!rec) return;
    const baseRows = editingRows[recId] || rec.rows || [];
    const nextRows = baseRows.filter((_,idx)=>idx!==i);
    setEditingRows(prev => ({ ...prev, [recId]: nextRows }));
    updateMedRecord(recId, {rows: nextRows});
  };

  const applyTemplate = (key) => {
    const tpl = LAB_TEMPLATES[key];
    if (!tpl) return;
    setLabForm(f => ({
      ...f,
      category: isUk ? tpl.category.uk : tpl.category.ru,
      customCategory: "",
      rows: tpl.rows.map(r => ({
        name: isUk ? r.uk : r.ru,
        current: "", ref: r.ref, unit: r.unit, status: "ok",
      })),
    }));
  };

  const handleSaveLab = () => {
    const cat = labForm.customCategory.trim() || labForm.category;
    if (!cat) return;
    addMedRecord({ ...labForm, category: cat, customCategory:"", profileId: currentProfile.id });
    setLabForm(emptyLab);
    setShowAdd(false);
  };

  const handleScanLabPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setScanningLab(true);
    try {
      const base64 = await compressImageToBase64(file);
      const parsed = await parseLabPhoto(base64, "image/jpeg", lang);
      const matchedCat = LAB_CATS.find(c => c.toLowerCase() === (parsed.category || "").toLowerCase());
      setLabForm(f => ({
        ...f,
        category: matchedCat || "",
        customCategory: matchedCat ? "" : (parsed.category || ""),
        date: parsed.date || f.date,
        rows: parsed.rows?.length ? parsed.rows : f.rows,
      }));
      if (!parsed.rows?.length) {
        alert(isUk ? "Не вдалося знайти рядки аналізів на фото." : "Не удалось найти строки анализов на фото.");
      }
    } catch (err) {
      console.error("Lab OCR error:", err);
      alert((isUk ? "Помилка розпізнавання бланка: " : "Ошибка распознавания бланка: ") + err.message);
    } finally {
      setScanningLab(false);
    }
  };

  const emptyDoc = { type:"doc", specialty:"", doctor:"", date: todayStr(), text:"", files:[] };
  const [docForm, setDocForm] = useState(emptyDoc);

  const handleDocFile = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    const items = await Promise.all(files.map(f => uploadToStorage(f, currentProfile.id)));
    setDocForm(f=>({...f, files:[...f.files, ...items]}));
    setUploading(false);
  };
  const handleSaveDoc = () => {
    if (!docForm.specialty || !docForm.text.trim()) return;
    addMedRecord({ ...docForm, profileId: currentProfile.id });
    setDocForm(emptyDoc);
    setShowAdd(false);
  };

  const emptyImg = { type:"img", imgType:"МРТ", bodyPart:"", date: todayStr(), description:"", images:[] };
  const [imgForm, setImgForm] = useState(emptyImg);

  const handleImgFile = async (e) => {
    const files = Array.from(e.target.files);
    setUploading(true);
    const items = await Promise.all(files.map(f => uploadToStorage(f, currentProfile.id)));
    setImgForm(f=>({...f, images:[...f.images, ...items]}));
    setUploading(false);
  };
  const handleSaveImg = () => {
    if (!imgForm.bodyPart.trim()) return;
    addMedRecord({ ...imgForm, profileId: currentProfile.id });
    setImgForm(emptyImg);
    setShowAdd(false);
  };

  const emptySymptom = { type:"symptom", date: todayStr(), text:"", description:"" };
  const [symptomForm, setSymptomForm] = useState(emptySymptom);

  const handleSaveSymptom = () => {
    const body = symptomForm.text.trim();
    if (!body) return;
    addMedRecord({
      type: "symptom",
      date: symptomForm.date,
      text: body,
      description: body,
      profileId: currentProfile.id,
    });
    setSymptomForm(emptySymptom);
    setShowAdd(false);
  };

  const diaryRecords = medRecords
    .filter(r => r.profileId === currentProfile.id && (r.type === "symptom" || r.type === "voice_note" || r.type === "voice"))
    .sort((a, b) => b.date.localeCompare(a.date));

  const STATUS_OPTIONS = [
    { v:"ok",   label:"✅", color:P.green,  bg:P.greenLight },
    { v:"warn", label:"⚠️", color:"#C9A020", bg:P.warnLight },
    { v:"bad",  label:"🔴", color:P.danger, bg:P.dangerLight },
  ];

  const tabs = [
    { id:"timeline", icon:"📅", label: isUk ? "Хроніка" : "Хроника" },
    { id:"lab", icon:"🩸", label: isUk ? "Аналізи"   : "Анализы" },
    { id:"doc", icon:"👨‍⚕️", label: isUk ? "Лікарі"    : "Врачи" },
    { id:"symptom", icon:"📝", label: isUk ? "Щоденник" : "Дневник" },
    { id:"img", icon:"🔬", label: isUk ? "Знімки"    : "Снимки" },
  ];

  return (
    <div>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
        <div style={{fontSize:18,fontWeight:700,color:P.text}}>{T.records}</div>
        {["lab", "doc", "img", "symptom"].includes(tab) && (
          <Btn onClick={()=>{ setShowAdd(true);
            if(tab==="lab") setLabForm(emptyLab);
            if(tab==="doc") setDocForm(emptyDoc);
            if(tab==="img") setImgForm({...emptyImg, imgType: IMG_TYPES[0]});
            if(tab==="symptom") setSymptomForm(emptySymptom);
          }} style={{padding:"6px 14px",fontSize:12}}>
            + {isUk?"Додати":"Добавить"}
          </Btn>
        )}
      </div>

      <div style={{display:"flex",gap:5,marginBottom:14}}>
        {tabs.map(t=>(
          <button key={t.id} onClick={()=>setTab(t.id)} style={{
            flex:1, background:tab===t.id?P.text:"transparent",
            color:tab===t.id?"#fff":P.textMid,
            border:`1px solid ${tab===t.id?P.text:P.border}`,
            borderRadius:10, padding:"8px 2px", fontSize:10,
            fontWeight:700, cursor:"pointer", fontFamily:"inherit",
            display:"flex", flexDirection:"column", alignItems:"center", gap:2,
          }}><span style={{fontSize:14}}>{t.icon}</span><span>{t.label}</span></button>
        ))}
      </div>

      {tab==="timeline" && <MedTimeline records={medRecords.filter(r=>r.profileId===currentProfile.id)} isUk={isUk} onOpenImg={setImgPreview} onDelete={setConfirmDel} />}

      {tab==="lab" && (
        <>
          {myRec("lab").length > 0 && (
            <div style={{display:"flex",gap:6,marginBottom:12}}>
              {[ { id:"records", label: isUk?"📋 Записи":"📋 Записи" }, { id:"dynamics", label: isUk?"📈 Динаміка":"📈 Динамика" } ].map(v=>(
                <button key={v.id} onClick={()=>setLabView(v.id)} style={{
                  flex:1, background: labView===v.id?P.text:P.card, color: labView===v.id?"#fff":P.textMid,
                  border:`1px solid ${labView===v.id?P.text:P.border}`,
                  borderRadius:10, padding:"7px 4px", fontSize:11, fontWeight:700,
                  cursor:"pointer", fontFamily:"inherit",
                }}>{v.label}</button>
              ))}
            </div>
          )}
          {myRec("lab").length===0 ? <EmptyChart label={isUk?"Немає аналізів":"Нет анализов"} /> 
            : labView==="dynamics" ? <LabDynamics records={myRec("lab")} isUk={isUk} />
            : myRec("lab").map(rec=>(
              <Card key={rec.id}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",cursor:"pointer"}} onClick={()=>setOpenId(openId===rec.id?null:rec.id)}>
                  <div style={{display:"flex",alignItems:"center",gap:10}}>
                    <div style={{fontSize:20}}>🩸</div>
                    <div>
                      <div style={{fontSize:14,fontWeight:700,color:P.text}}>{rec.category}</div>
                      <div style={{fontSize:11,color:P.textMid}}>{fmtDate(rec.date)}</div>
                    </div>
                  </div>
                  <div style={{display:"flex",alignItems:"center",gap:8}}>
                    {rec.rows?.length>0 && (
                      <div style={{display:"flex",gap:3}}>
                        {["ok","warn","bad"].map(s=>{
                          const cnt = rec.rows.filter(r=>r.status===s).length;
                          if(!cnt) return null;
                          const o = STATUS_OPTIONS.find(x=>x.v===s);
                          return <span key={s} style={{background:o.bg,color:o.color,borderRadius:6,padding:"1px 6px",fontSize:9,fontWeight:700}}>{o.label}{cnt}</span>;
                        })}
                      </div>
                    )}
                    <button onClick={e=>{e.stopPropagation();setConfirmDel(rec.id);}} style={{background:"none",border:"none",cursor:"pointer",color:P.textLight,fontSize:13}}>🗑</button>
                    <span style={{color:P.textLight,fontSize:13}}>{openId===rec.id?"▲":"▼"}</span>
                  </div>
                </div>
                {openId===rec.id && (
                  <div style={{marginTop:10,borderTop:`1px solid ${P.border}`,paddingTop:10}}>
                    {(editingRows[rec.id] || rec.rows || []).map((row,ri)=>(
                      <div key={ri} style={{ display:"grid",gridTemplateColumns:"1fr 70px 80px 36px 28px", gap:4,padding:"4px 4px",borderRadius:8, background:ri%2===0?P.bg:"transparent",alignItems:"center",marginBottom:2 }}>
                        <input value={row.name} onChange={e=>saveLabRow(rec.id,ri,"name",e.target.value)} style={{fontSize:11,color:P.text,border:"none",background:"transparent",outline:"none",width:"100%",fontFamily:"inherit"}} />
                        <input value={row.current} onChange={e=>saveLabRow(rec.id,ri,"current",e.target.value)} style={{width:"100%",fontSize:11,fontWeight:700,color:statusColor(row.status),border:"none",background:"transparent",outline:"none",fontFamily:"inherit"}} />
                        <input value={row.ref} onChange={e=>saveLabRow(rec.id,ri,"ref",e.target.value)} style={{fontSize:10,color:P.textMid,border:"none",background:"transparent",outline:"none",width:"100%",fontFamily:"inherit"}} />
                        <div style={{display:"flex",gap:2}}> {STATUS_OPTIONS.map(s=>( <button key={s.v} onClick={()=>saveLabRow(rec.id,ri,"status",s.v)} style={{ width:10,height:10,borderRadius:"50%",border:`2px solid ${row.status===s.v?P.text:"transparent"}`, background:s.bg,cursor:"pointer",padding:0 }} /> ))} </div>
                        <button onClick={()=>removeRowFromExisting(rec.id,ri)} style={{background:"none",border:"none",cursor:"pointer",color:P.textLight,fontSize:12}}>✕</button>
                      </div>
                    ))}
                    <button onClick={()=>addRowToExisting(rec.id)} style={{ marginTop:6,width:"100%",background:"transparent", border:`1.5px dashed ${P.border}`,borderRadius:8, padding:"6px",fontSize:11,color:P.textMid,cursor:"pointer",fontFamily:"inherit",fontWeight:600 }}>+ {isUk?"Додати рядок":"Добавить строку"}</button>
                  </div>
                )}
              </Card>
            ))}
        </>
      )}

      {tab==="symptom" && (
        <>
          {diaryRecords.length===0 ? <EmptyChart label={isUk?"Немає записів":"Нет записей"} /> : <MedTimeline records={diaryRecords} isUk={isUk} onOpenImg={setImgPreview} onDelete={setConfirmDel} />}
        </>
      )}

      {tab==="doc" && (
        <>
          {myRec("doc").length===0 ? <EmptyChart label={isUk?"Немає заключень":"Нет заключений"} /> : myRec("doc").map(rec=>(
            <Card key={rec.id} style={{borderLeft:`3px solid ${P.sand}`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                <div style={{display:"flex",gap:10,flex:1}}>
                  <div style={{fontSize:22}}>👨‍⚕️</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:13,fontWeight:700,color:P.text}}>{rec.specialty}</div>
                    {rec.doctor && <div style={{fontSize:11,color:P.textMid}}>{rec.doctor}</div>}
                    <div style={{fontSize:11,color:P.textLight,marginBottom:6}}>{fmtDate(rec.date)}</div>
                    <div style={{fontSize:12,color:P.text,lineHeight:1.6,whiteSpace:"pre-wrap"}}>{rec.text}</div>
                    {rec.files && rec.files.length > 0 && (
                      <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:8}}>
                        {rec.files.map((f, fi) => (
                          <StorageFileChip key={fi} item={f} onOpenImg={setImgPreview} />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <button onClick={()=>setConfirmDel(rec.id)} style={{background:"none",border:"none",cursor:"pointer",color:P.textLight,fontSize:13,flexShrink:0}}>🗑</button>
              </div>
            </Card>
          ))}
        </>
      )}

      {tab==="img" && (
        <>
          {myRec("img").length===0 ? <EmptyChart label={isUk?"Немає знімків":"Нет снимков"} /> : myRec("img").map(rec=>(
            <Card key={rec.id}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                <div style={{flex:1}}>
                  <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                    <Badge label={rec.imgType} color={P.green} bg={P.greenLight} />
                    <span style={{fontSize:11,color:P.textMid}}>{fmtDate(rec.date)}</span>
                  </div>
                  {rec.bodyPart && <div style={{fontSize:13,fontWeight:700,color:P.text,marginBottom:4}}>{rec.bodyPart}</div>}
                  {rec.description && <div style={{fontSize:12,color:P.textMid,lineHeight:1.6,whiteSpace:"pre-wrap",marginBottom:8}}>{rec.description}</div>}
                  {rec.images && rec.images.length > 0 && (
                    <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:6}}>
                      {rec.images.map((img, ii) => (
                        <StorageThumb key={ii} item={img} size={64} onClick={setImgPreview} />
                      ))}
                    </div>
                  )}
                </div>
                <button onClick={()=>setConfirmDel(rec.id)} style={{background:"none",border:"none",cursor:"pointer",color:P.textLight,fontSize:13}}>🗑</button>
              </div>
            </Card>
          ))}
        </>
      )}

      <RecordAddModals
        showAdd={showAdd}
        setShowAdd={setShowAdd}
        tab={tab}
        isUk={isUk}
        T={T}
        LAB_CATS={LAB_CATS}
        LAB_TEMPLATES={LAB_TEMPLATES}
        DOC_TYPES={DOC_TYPES}
        IMG_TYPES={IMG_TYPES}
        labForm={labForm}
        setLabForm={setLabForm}
        addLabRow={addLabRow}
        removeLabRow={removeLabRow}
        updateLabRow={updateLabRow}
        applyTemplate={applyTemplate}
        handleSaveLab={handleSaveLab}
        scanningLab={scanningLab}
        handleScanLabPhoto={handleScanLabPhoto}
        docForm={docForm}
        setDocForm={setDocForm}
        handleDocFile={handleDocFile}
        handleSaveDoc={handleSaveDoc}
        imgForm={imgForm}
        setImgForm={setImgForm}
        handleImgFile={handleImgFile}
        handleSaveImg={handleSaveImg}
        symptomForm={symptomForm}
        setSymptomForm={setSymptomForm}
        handleSaveSymptom={handleSaveSymptom}
        uploading={uploading}
        startVoiceDoc={startVoiceDoc}
        stopVoiceDoc={stopVoiceDoc}
        isListeningDoc={isListeningDoc}
        isProcessingDoc={isProcessingDoc}
        startVoiceImg={startVoiceImg}
        stopVoiceImg={stopVoiceImg}
        isListeningImg={isListeningImg}
        isProcessingImg={isProcessingImg}
        startVoiceSymptom={startVoiceSymptom}
        stopVoiceSymptom={stopVoiceSymptom}
        isListeningSymptom={isListeningSymptom}
        isProcessingSymptom={isProcessingSymptom}
      />

      {imgPreview && (
        <div onClick={()=>setImgPreview(null)} style={{
          position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",
          display:"flex",alignItems:"center",justifyContent:"center",
          zIndex:2000,padding:20,cursor:"zoom-out",
        }}>
          <img src={imgPreview} alt="preview"
            style={{maxWidth:"100%",maxHeight:"90vh",borderRadius:12,objectFit:"contain"}} />
        </div>
      )}

      <Modal open={!!confirmDel} onClose={()=>setConfirmDel(null)}
        title={isUk?"Видалити запис?":"Удалить запись?"}>
        <div style={{display:"flex",gap:8}}>
          <Btn onClick={()=>setConfirmDel(null)} outline color={P.textMid} style={{flex:1}}>{T.no}</Btn>
          <Btn onClick={()=>{deleteMedRecord(confirmDel);setConfirmDel(null);}} color={P.danger} style={{flex:1}}>{T.yes}</Btn>
        </div>
      </Modal>
    </div>
  );
}

export default RecordsScreen;

// ─── EXCEL GENERATOR ──────────────────────────────────────────────────────────