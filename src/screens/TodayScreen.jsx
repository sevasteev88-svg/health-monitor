import React, { useState, useMemo, useRef } from 'react';
import { P, LANGS } from '../constants/index.js';
import { Card, Btn, Badge, SectionLabel, Modal, Ring, VitalTile } from '../components/ui/index.jsx';
import {
  fmtTime,
  todayStr,
  localDateTimeStr,
  evalBP,
  evalPulse,
  evalWater,
  evalSleep,
  evalSpo2,
  evalTemp,
  evalHrv,
  evalSteps,
  evalMood,
  evalWeight,
  calcBMI,
  evalGlucose,
  evalResp,
  evalVo2,
  evalRestPulse,
  stabilityStatus,
  evalAsym,
  evalStepLen
} from '../utils/index.js';
import { useApp } from '../contexts/AppContext.jsx';
import { parseVoiceInput, parseVoiceAudio } from '../services/gemini.js';
import { WeeklySummary } from './WeeklySummary.jsx';
import { TodayModals } from '../components/TodayModals.jsx';

export function TodayScreen() {
  const { currentProfile, vitals, addVital, deleteVital, updateVital, norms, T, easyMode,
          medications, medLogs, medMeta, caregiver, addMedLog, addMedRecord, medRecords, setActiveTab } = useApp();
  const isUk = T === LANGS.uk;
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState({});
  const [showExtraVitals, setShowExtraVitals] = useState(false);
  const [shareNotice, setShareNotice] = useState(false);
  const [saveNotice, setSaveNotice] = useState(false);
  const [confirmDelVital, setConfirmDelVital] = useState(null);

  // Voice Input State & Refs (MediaRecorder + Gemini Audio)
  const [isListening, setIsListening] = useState(false);
  const [voiceText, setVoiceText] = useState("");
  const [parsedData, setParsedData] = useState(null);
  const [voiceModal, setVoiceModal] = useState(false);
  const [isProcessingVoice, setIsProcessingVoice] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const streamRef = useRef(null);
  const recordTimerRef = useRef(null);

  const today = todayStr();
  const todayDow = new Date().getDay();

  // Today's Medications Schedule
  const todayMedsSchedule = useMemo(() => {
    if (!currentProfile) return [];
    const myMeds = medications.filter(m => m.profileId === currentProfile.id && m.active !== false);
    const res = [];
    myMeds.forEach(med => {
      const meta = medMeta?.[med.id];
      if (meta?.startDate && today < meta.startDate) return;
      if (meta?.endDate && today > meta.endDate) return;
      const days = (med.days && med.days.length > 0) ? med.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
      if (!days.includes(Number(todayDow))) return;
      (med.times || []).forEach(time => {
        const logKey = `${med.id}_${today}_${time}`;
        const log = medLogs.find(l => l.key === logKey);
        res.push({ med, time, logKey, status: log?.status || null });
      });
    });
    return res.sort((a, b) => a.time.localeCompare(b.time));
  }, [currentProfile, medications, medLogs, medMeta, today, todayDow]);

  const toggleMedTaken = (logKey, medId, currentStatus) => {
    const newStatus = currentStatus === "taken" ? null : "taken";
    addMedLog({ key: logKey, medId, profileId: currentProfile.id, date: today, status: newStatus });
  };

  const stopVoiceInput = () => {
    setIsListening(false);
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch (e) {
        console.warn("mediaRecorder stop warning:", e);
      }
    }
  };

  const startVoiceInput = async () => {
    if (isListening) {
      stopVoiceInput();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      alert(isUk ? "Ваш браузер не підтримує запис аудіо." : "Ваш браузер не поддерживает запись аудио.");
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      let mimeType = "";
      if (window.MediaRecorder) {
        if (MediaRecorder.isTypeSupported("audio/mp4")) {
          mimeType = "audio/mp4";
        } else if (MediaRecorder.isTypeSupported("audio/webm;codecs=opus")) {
          mimeType = "audio/webm;codecs=opus";
        } else if (MediaRecorder.isTypeSupported("audio/webm")) {
          mimeType = "audio/webm";
        }
      }

      const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        // Release mic tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(t => t.stop());
          streamRef.current = null;
        }
        if (recordTimerRef.current) {
          clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }

        const recordedMime = recorder.mimeType || mimeType || "audio/mp4";
        const audioBlob = new Blob(audioChunksRef.current, { type: recordedMime });

        if (audioBlob.size < 500) {
          setIsListening(false);
          setIsProcessingVoice(false);
          return;
        }

        setIsProcessingVoice(true);

        const reader = new FileReader();
        reader.readAsDataURL(audioBlob);
        reader.onloadend = async () => {
          try {
            const base64Audio = reader.result.split(',')[1];
            const activeMedNames = medications
              .filter(m => m.profileId === currentProfile?.id && m.active !== false)
              .map(m => m.name);

            const result = await parseVoiceAudio(base64Audio, recordedMime, activeMedNames);
            setVoiceText(result.transcript || "");
            setParsedData(result.data || {});
            setVoiceModal(true);
          } catch (err) {
            console.error("Audio processing error:", err);
            alert((isUk ? "Помилка аналізу запису: " : "Ошибка анализа записи: ") + err.message);
          } finally {
            setIsProcessingVoice(false);
          }
        };
      };

      recorder.start(250);
      setIsListening(true);
      setRecordSeconds(0);
      recordTimerRef.current = setInterval(() => {
        setRecordSeconds(s => s + 1);
      }, 1000);

    } catch (err) {
      console.error("getUserMedia error:", err);
      setIsListening(false);
      setIsProcessingVoice(false);
      if (err.name === "NotAllowedError" || err.name === "PermissionDeniedError") {
        alert(isUk ? "Будь ласка, дозвольте доступ до мікрофона у браузері." : "Пожалуйста, разрешите доступ к микрофону в браузере.");
      } else {
        alert((isUk ? "Помилка мікрофона: " : "Ошибка микрофона: ") + err.message);
      }
    }
  };

  const confirmVoiceData = () => {
    let datetime = localDateTimeStr() + ":00";
    if (parsedData.time && /^\d{1,2}:\d{2}$/.test(parsedData.time)) {
      const [hh, mm] = parsedData.time.split(':');
      datetime = `${today}T${hh.padStart(2, '0')}:${mm}:00`;
    }

    if (parsedData.sys && parsedData.dia) {
      addVital({ 
        type: "bp", 
        profileId: currentProfile.id, 
        date: datetime, 
        sys: parsedData.sys, 
        dia: parsedData.dia, 
        pulse: parsedData.pulse || null 
      });
    }

    // Create standalone pulse entry only when BP was not recorded together with it
    if (parsedData.pulse && !(parsedData.sys && parsedData.dia)) {
      addVital({ type: "pulse", profileId: currentProfile.id, date: datetime, value: parsedData.pulse });
    }

    if (parsedData.water) {
      const existingLargeWater = todayVitals.find(v => v.type === "water" && v.value >= 1.0);
      if (parsedData.water >= 1.0 && existingLargeWater) {
        updateVital(existingLargeWater.id, { value: parsedData.water, date: datetime });
      } else {
        addVital({ type: "water", profileId: currentProfile.id, date: datetime, value: parsedData.water });
      }
    }
    if (parsedData.sleep) addVital({ type: "sleep", profileId: currentProfile.id, date: datetime, value: parsedData.sleep });
    if (parsedData.weight) addVital({ type: "weight", profileId: currentProfile.id, date: datetime, value: parsedData.weight });
    if (parsedData.temp) addVital({ type: "temp", profileId: currentProfile.id, date: datetime, value: parsedData.temp });
    if (parsedData.glucose) addVital({ type: "glucose", profileId: currentProfile.id, date: datetime, value: parsedData.glucose, glucoseCtx: parsedData.glucoseCtx || "fasting" });
    
    if (parsedData.steps) {
      const existingStep = todayVitals.find(v => v.type === "steps");
      if (existingStep) {
        updateVital(existingStep.id, { value: parsedData.steps, date: datetime });
      } else {
        addVital({ type: "steps", profileId: currentProfile.id, date: datetime, value: parsedData.steps });
      }
    }
    if (parsedData.spo2) addVital({ type: "spo2", profileId: currentProfile.id, date: datetime, value: parsedData.spo2 });
    if (parsedData.hrv) addVital({ type: "hrv", profileId: currentProfile.id, date: datetime, value: parsedData.hrv });
    
    if (parsedData.mood) {
      addVital({ type: "mood", profileId: currentProfile.id, date: datetime, value: parsedData.mood });
    }

    if (parsedData.resp) addVital({ type: "resp", profileId: currentProfile.id, date: datetime, value: parsedData.resp });
    if (parsedData.vo2) addVital({ type: "vo2", profileId: currentProfile.id, date: datetime, value: parsedData.vo2 });
    if (parsedData.restpulse) addVital({ type: "restpulse", profileId: currentProfile.id, date: datetime, value: parsedData.restpulse });
    
    if (parsedData.medTaken && todayMedsSchedule.length > 0) {
      const q = parsedData.medTaken.toLowerCase();
      const matched = todayMedsSchedule.find(s => s.med.name.toLowerCase().includes(q) || q.includes(s.med.name.toLowerCase()))
        || todayMedsSchedule.find(s => s.status !== "taken")
        || todayMedsSchedule[0];
      if (matched) {
        addMedLog({ key: matched.logKey, medId: matched.med.id, profileId: currentProfile.id, date: today, status: "taken" });
      }
    }

    // Save full transcribed voice note to medical card (Timeline / Chronicle)
    const fullVoiceText = (voiceText || "").trim();
    if (fullVoiceText) {
      addMedRecord({
        type: "voice_note",
        title: isUk ? "🎙️ Голосова замітка" : "🎙️ Голосовая заметка",
        description: fullVoiceText,
        note: parsedData.symptom || "",
        text: fullVoiceText,
        date: today,
        profileId: currentProfile.id
      });
    }
    if (parsedData.symptom) {
      addMedRecord({
        type: "symptom",
        title: isUk ? "Самопочуття / Скарги" : "Самочувствие / Жалобы",
        description: parsedData.symptom,
        note: parsedData.symptom,
        text: parsedData.symptom,
        date: today,
        profileId: currentProfile.id
      });
    }

    setVoiceModal(false);
    setParsedData(null);
    setSaveNotice(true);
    setTimeout(() => setSaveNotice(false), 3000);
  };

  const todayVitals = vitals.filter(v => v.profileId === currentProfile.id && v.date.startsWith(today));

  const last = (type) => vitals
    .filter(v => v.profileId === currentProfile.id && v.type === type)
    .sort((a, b) => b.date.localeCompare(a.date))[0] || null;

  const lastBP        = last("bp");

  // Pulse can come from standalone pulse record OR blood pressure monitor record!
  const lastPulse = (() => {
    const pVital = last("pulse");
    const bpVital = last("bp");
    if (!bpVital?.pulse) return pVital;
    if (!pVital) return { value: bpVital.pulse, date: bpVital.date };
    return bpVital.date >= pVital.date ? { value: bpVital.pulse, date: bpVital.date } : pVital;
  })();

  const lastSleep     = last("sleep");
  const lastWeight    = last("weight");
  const lastTemp      = last("temp");
  const lastSpo2      = last("spo2");
  const lastHrv       = last("hrv");
  const lastMood      = last("mood");
  const lastGlucose   = last("glucose");
  const lastResp      = last("resp");
  const lastVo2       = last("vo2");
  const lastRestPulse = last("restpulse");
  const lastStability = last("stability");
  const lastAsym      = last("asym");
  const lastStepLen   = last("steplen");

  // Today's symptom from medRecords: ONLY real symptom records or short note, never long transcription text
  const todaySymptomRecord = (medRecords || []).find(r => r.profileId === currentProfile.id && r.type === "symptom" && r.date?.startsWith(today));
  const rawSymptomText = (todaySymptomRecord?.description || todaySymptomRecord?.note || "").trim();
  const isTooLongOrFullText = rawSymptomText.length > 50 || /тиск|давлен|пульс|сон|шаг|вод/i.test(rawSymptomText);
  const cleanSymptom = isTooLongOrFullText ? "" : rawSymptomText;

  // Water: if any entry >= 1.0 (indicating a daily total like 2.5L was logged), take the latest entry instead of summing
  const todayWater = (() => {
    const list = todayVitals.filter(v => v.type === "water").sort((a, b) => b.date.localeCompare(a.date));
    if (list.length === 0) return 0;
    const hasDailyTotal = list.find(v => v.value >= 1.0);
    return hasDailyTotal ? hasDailyTotal.value : list.reduce((s, v) => s + (v.value || 0), 0);
  })();

  // Steps: ALWAYS take the latest reported step total for today (cumulative daily count from watch/phone)
  const todaySteps = (() => {
    const list = todayVitals.filter(v => v.type === "steps").sort((a, b) => b.date.localeCompare(a.date));
    return list[0]?.value || 0;
  })();

  const bpStatus        = lastBP ? evalBP(lastBP.sys, lastBP.dia, norms) : "ok";
  const pulseStatus     = lastPulse ? evalPulse(lastPulse.value, norms) : "ok";
  const waterStatus     = evalWater(todayWater, norms);
  const sleepStatus     = lastSleep && lastSleep.date.startsWith(today) ? evalSleep(lastSleep.value, norms) : "ok";
  const weightStatus    = lastWeight ? evalWeight(lastWeight.value, norms) : "ok";
  const tempStatus      = lastTemp ? evalTemp(lastTemp.value, norms) : "ok";
  const spo2Status      = lastSpo2 ? evalSpo2(lastSpo2.value, norms) : "ok";
  const hrvStatus       = lastHrv ? evalHrv(lastHrv.value, norms) : "ok";
  const stepsStatus     = evalSteps(todaySteps, norms);
  const moodStatus      = lastMood && lastMood.date.startsWith(today) ? evalMood(lastMood.value) : "ok";
  const glucoseStatus   = lastGlucose ? evalGlucose(lastGlucose.value, lastGlucose.glucoseCtx, norms) : "ok";
  const respStatus      = (lastResp && lastResp.value != null) ? evalResp(lastResp.value, norms) : "ok";
  const vo2Status       = (lastVo2 && lastVo2.value != null) ? evalVo2(lastVo2.value, norms) : "ok";
  const restPulseStatus = (lastRestPulse && lastRestPulse.value != null) ? evalRestPulse(lastRestPulse.value, norms) : "ok";
  const stabStatus      = (lastStability && lastStability.stabValue) ? stabilityStatus(lastStability.stabValue) : "ok";
  const asymStatus      = (lastAsym && lastAsym.value != null) ? evalAsym(lastAsym.value, norms) : "ok";
  const stepLenStatus   = (lastStepLen && lastStepLen.value != null) ? evalStepLen(lastStepLen.value, norms) : "ok";

  // Progress — count today's filled slots
  const filled = [
    lastBP && lastBP.date.startsWith(today),
    lastPulse && lastPulse.date.startsWith(today),
    lastGlucose && lastGlucose.date.startsWith(today),
    todayWater > 0,
    lastSleep && lastSleep.date.startsWith(today),
    lastWeight && lastWeight.date.startsWith(today),
    lastTemp && lastTemp.date.startsWith(today),
    todaySteps > 0,
    (lastMood && lastMood.date.startsWith(today)) || Boolean(cleanSymptom),
  ].filter(Boolean).length;
  const TOTAL = 9;

  const openModal = (type) => { setForm({ datetime: localDateTimeStr() }); setModal(type); };
  const saveVital = (type, data) => {
    if (data.editId) {
      updateVital(data.editId, { ...data, date: data.datetime + ":00" });
    } else {
      addVital({ type, profileId: currentProfile.id, date: data.datetime + ":00", ...data });
    }
    setModal(null);
  };

  const todayDisplay = new Date().toLocaleDateString(isUk ? "uk-UA" : "ru-RU", { day: "numeric", month: "long", year: "numeric" });
  const bmi = lastWeight && norms.heightCm ? calcBMI(lastWeight.value, norms.heightCm) : null;

  const handleShare = async () => {
    const pulseVal = lastPulse?.value || lastBP?.pulse;
    const bpText = lastBP 
      ? `${T.pressure}: ${lastBP.sys}/${lastBP.dia}` + (pulseVal ? ` (${T.pulse}: ${pulseVal})` : '') 
      : `${T.pressure}: ${isUk ? "ще не вимірювали" : "ещё не измеряли"}`;
    const takenCount = todayMedsSchedule.filter(m => m.status === 'taken').length;
    const medsText = todayMedsSchedule.length > 0 ? `${T.meds}: ${takenCount}/${todayMedsSchedule.length} ${T.taken.toLowerCase()}` : '';
    const glucoseText = lastGlucose && lastGlucose.date.startsWith(today) ? `${T.glucose}: ${lastGlucose.value} ${T.glucoseUnit}` : '';
    
    // Include mood AND symptoms in Telegram text!
    const feelings = [];
    if (lastMood && lastMood.date.startsWith(today)) feelings.push(`${lastMood.value}/10`);
    if (cleanSymptom) feelings.push(cleanSymptom);
    const moodText = feelings.length > 0 ? `• ${T.mood}: ${feelings.join(" — ")}` : '';

    const lines = [
      `❤️ ${T.appName} — ${currentProfile.name}`,
      `📅 ${todayDisplay}`,
      `• ${bpText}`,
      medsText && `• ${medsText}`,
      glucoseText && `• ${glucoseText}`,
      moodText,
    ].filter(Boolean);

    const shareContent = lines.join("\n");

    if (navigator.share) {
      try {
        await navigator.share({
          title: `${T.appName} — ${currentProfile.name}`,
          text: shareContent,
        });
      } catch (e) {
        // User cancelled share
      }
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(shareContent);
      setShareNotice(true);
      setTimeout(() => setShareNotice(false), 3000);
    }
  };

  const handleEmergencyShare = async () => {
    const parts = [
      `🚨 ${isUk ? "УВАГА! Критичні показники" : "ВНИМАНИЕ! Критические показатели"} — ${currentProfile.name}`,
      `📅 ${todayDisplay}`,
    ];
    if (lastBP && lastBP.date.startsWith(today)) {
      parts.push(`❤️ ${T.pressure}: ${lastBP.sys}/${lastBP.dia}${lastBP.pulse ? ` (${T.pulse}: ${lastBP.pulse})` : ""} · ${fmtTime(lastBP.date)}`);
    }
    if (lastGlucose && lastGlucose.date.startsWith(today)) {
      parts.push(`🩸 ${T.glucose}: ${lastGlucose.value} ${T.glucoseUnit} · ${fmtTime(lastGlucose.date)}`);
    }
    if (cleanSymptom) parts.push(`📝 ${cleanSymptom}`);
    const text = parts.join("\n");

    if (navigator.share) {
      try {
        await navigator.share({ title: `${T.appName} — SOS`, text });
        return;
      } catch {}
    }
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text);
      setShareNotice(true);
      setTimeout(() => setShareNotice(false), 3000);
    }
  };

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 12, color: P.textLight, fontWeight: 600 }}>{T.today}</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: P.text }}>{todayDisplay}</div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <button onClick={handleShare} style={{
            background: P.greenLight, border: `1px solid ${P.green}`, borderRadius: 12,
            padding: "6px 12px", fontSize: 12, fontWeight: 700, color: P.green,
            cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5,
          }}>
            <span>💬</span>
            <span>{isUk ? "Поділитися" : "Поделиться"}</span>
          </button>
          <Badge label={`${filled}/${TOTAL}`} color={P.green} bg={P.greenLight} />
        </div>
      </div>

      {/* Share Toast */}
      {shareNotice && (
        <div style={{
          background: P.green, color: "#fff", padding: "10px 14px", borderRadius: 12,
          fontSize: 13, fontWeight: 600, marginBottom: 12, textAlign: "center",
          animation: "slideUp 0.2s ease"
        }}>
          ✅ {T.reportCopied}
        </div>
      )}

      {/* Health advice / status banner for mom */}
      {lastBP && lastBP.date.startsWith(today) && (
        <div style={{
          background: bpStatus === "ok" ? P.greenLight : bpStatus === "warn" ? P.warnLight : P.dangerLight,
          border: `1px solid ${bpStatus === "ok" ? "#B8DFBE" : bpStatus === "warn" ? "#F5DE9C" : "#F7BEBE"}`,
          borderRadius: 14, padding: "12px 14px", marginBottom: 12,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 24 }}>{bpStatus === "ok" ? "💚" : bpStatus === "warn" ? "⚠️" : "🔴"}</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: P.text }}>
                {bpStatus === "ok"
                  ? (isUk ? "Тиск у нормі! Чудовий результат." : "Давление в норме! Отличный результат.")
                  : bpStatus === "warn"
                  ? (isUk ? "Тиск трохи вище звичайного. Відпочиньте 30 хвилин." : "Давление немного выше обычного. Отдохните 30 минут.")
                  : (isUk ? "Тиск критичний! Прийміть ліки, приляжте та зверніться по допомогу." : "Давление критическое! Примите лекарства, прилягте и обратитесь за помощью.")}
              </div>
              <div style={{ fontSize: 11, color: P.textMid, marginTop: 2 }}>
                {lastBP.sys}/{lastBP.dia} {T.pressureUnit} {lastBP.pulse ? `(пульс ${lastBP.pulse})` : ""} · {fmtTime(lastBP.date)}
              </div>
            </div>
          </div>
          {bpStatus === "bad" && (
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              {caregiver?.phone && (
                <a href={`tel:${caregiver.phone}`} style={{
                  flex: 1, background: P.danger, color: "#fff", borderRadius: 10,
                  padding: "8px 12px", fontSize: 12, fontWeight: 700, textDecoration: "none",
                  textAlign: "center", minHeight: 36, display: "inline-flex", alignItems: "center", justifyContent: "center",
                }}>
                  📞 {isUk ? `Подзвонити ${caregiver.name || "рідним"}` : `Позвонить ${caregiver.name || "родным"}`}
                </a>
              )}
              <button onClick={handleEmergencyShare} style={{
                flex: 1, background: P.card, color: P.danger, border: `1.5px solid ${P.danger}`,
                borderRadius: 10, padding: "8px 12px", fontSize: 12, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit", minHeight: 36,
              }}>
                🚨 {isUk ? "Надіслати тривожний звіт" : "Отправить тревожный отчёт"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Critical Glucose alert banner */}
      {lastGlucose && lastGlucose.date.startsWith(today) && glucoseStatus === "bad" && (
        <div style={{
          background: P.dangerLight, border: "1px solid #F7BEBE",
          borderRadius: 14, padding: "12px 14px", marginBottom: 12,
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontSize: 24 }}>🩸</span>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 13, fontWeight: 700, color: P.text }}>
                {lastGlucose.value < 3.5
                  ? (isUk ? "Критично низький цукор! Терміново випийте солодкого чаю." : "Критически низкий сахар! Срочно выпейте сладкого чая.")
                  : (isUk ? "Дуже високий цукор! Зверніться по медичну допомогу." : "Очень высокий сахар! Обратитесь за медицинской помощью.")}
              </div>
              <div style={{ fontSize: 11, color: P.textMid, marginTop: 2 }}>
                {lastGlucose.value} {T.glucoseUnit} · {fmtTime(lastGlucose.date)}
              </div>
            </div>
          </div>
          {bpStatus !== "bad" && (
            <div style={{ display: "flex", gap: 8, marginTop: 10, flexWrap: "wrap" }}>
              {caregiver?.phone && (
                <a href={`tel:${caregiver.phone}`} style={{
                  flex: 1, background: P.danger, color: "#fff", borderRadius: 10,
                  padding: "8px 12px", fontSize: 12, fontWeight: 700, textDecoration: "none",
                  textAlign: "center", minHeight: 36, display: "inline-flex", alignItems: "center", justifyContent: "center",
                }}>
                  📞 {isUk ? `Подзвонити ${caregiver.name || "рідним"}` : `Позвонить ${caregiver.name || "родным"}`}
                </a>
              )}
              <button onClick={handleEmergencyShare} style={{
                flex: 1, background: P.card, color: P.danger, border: `1.5px solid ${P.danger}`,
                borderRadius: 10, padding: "8px 12px", fontSize: 12, fontWeight: 700,
                cursor: "pointer", fontFamily: "inherit", minHeight: 36,
              }}>
                🚨 {isUk ? "Надіслати тривожний звіт" : "Отправить тревожный отчёт"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ── BIG FRIENDLY VOICE ASSISTANT CARD ── */}
      <Card style={{
        background: isListening ? P.dangerLight : isProcessingVoice ? P.greenLight : P.card,
        border: `2px solid ${isListening ? P.danger : isProcessingVoice ? P.green : P.green}`,
        padding: "14px 16px", marginBottom: 12,
        boxShadow: "0 2px 8px rgba(44,40,37,0.06)",
        cursor: "pointer",
        transition: "all 0.2s ease",
      }} onClick={isListening ? stopVoiceInput : startVoiceInput}>
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div style={{
            width: 48, height: 48, borderRadius: "50%",
            background: isListening ? P.danger : isProcessingVoice ? P.green : P.greenLight,
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 24, flexShrink: 0,
            animation: (isListening || isProcessingVoice) ? "pulse 1s infinite" : "none"
          }}>
            {isListening ? "⏹️" : isProcessingVoice ? "⏳" : "🎙️"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: P.text, display: "flex", alignItems: "center", gap: 6 }}>
              <span>
                {isListening 
                  ? `${isUk ? "🔴 Запис..." : "🔴 Запись..."} 0:${String(recordSeconds).padStart(2, '0')}`
                  : isProcessingVoice 
                  ? (isUk ? "Розпізнаю показники..." : "Распознаю показатели...")
                  : (isUk ? "Голосовий помічник" : "Голосовой помощник")}
              </span>
              {isListening && (
                <span style={{
                  display: "inline-block", width: 8, height: 8, borderRadius: "50%",
                  background: P.danger, animation: "pulse 0.8s infinite"
                }} />
              )}
            </div>
            <div style={{
              fontSize: 12,
              color: isListening ? P.danger : P.textMid,
              marginTop: 3,
              fontWeight: isListening ? 600 : 400,
            }}>
              {isListening 
                ? (isUk ? "Говоріть у мікрофон, потім натисніть «Готово»" : "Говорите в микрофон, затем нажмите «Готово»")
                : isProcessingVoice
                ? (isUk ? "Секундочку, Gemini аналізує слова..." : "Секундочку, Gemini анализирует слова...")
                : (isUk ? "Натисніть і скажіть: «О 13:00 тиск 120 на 80, пульс 70»" : "Нажмите и скажите: «В 13:00 давление 120 на 80, пульс 70»")}
            </div>
          </div>
          {isListening && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                stopVoiceInput();
              }}
              style={{
                background: P.danger, color: "#fff", border: "none",
                borderRadius: 12, padding: "8px 14px", fontSize: 13, fontWeight: 700,
                cursor: "pointer", flexShrink: 0, boxShadow: "0 2px 6px rgba(220,53,69,0.3)"
              }}
            >
              ✅ {isUk ? "Готово" : "Готово"}
            </button>
          )}
        </div>
      </Card>

      {saveNotice && (
        <div style={{
          background: P.greenLight, border: `1px solid ${P.green}`, borderRadius: 12,
          padding: "10px 14px", marginBottom: 12, color: P.green, fontWeight: 700, fontSize: 13,
          textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: 8
        }}>
          ✅ {isUk ? "Показники успішно збережено!" : "Показатели успешно сохранены!"}
        </div>
      )}

      {/* ── MEDICATIONS TODAY BLOCK (ALWAYS VISIBLE) ── */}
      <Card style={{ marginBottom: 12 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <SectionLabel style={{ margin: 0 }}>💊 {T.medsToday}</SectionLabel>
          {todayMedsSchedule.length > 0 && (
            <div style={{ fontSize: 12, fontWeight: 700, color: P.textMid }}>
              {todayMedsSchedule.filter(m => m.status === 'taken').length} / {todayMedsSchedule.length}
            </div>
          )}
        </div>
        {todayMedsSchedule.length > 0 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {todayMedsSchedule.map((item, idx) => {
              const isTaken = item.status === "taken";
              const meta = medMeta?.[item.med.id];
              const lowStock = meta?.stock != null && meta.stock <= (meta.refillAt ?? 5);
              return (
                <div key={item.logKey || idx} style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  background: isTaken ? P.greenLight : P.bg,
                  borderRadius: 14, padding: "10px 14px",
                  border: `1px solid ${isTaken ? "#B8DFBE" : P.border}`,
                  transition: "all 0.15s ease",
                }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                      <span style={{ fontSize: 12, fontWeight: 800, color: P.textMid }}>{item.time}</span>
                      <span style={{ fontSize: 14, fontWeight: 700, color: P.text }}>{item.med.name}</span>
                    </div>
                    <div style={{ fontSize: 12, color: P.textMid, marginTop: 2 }}>
                      {item.med.dose} {item.med.unit} {item.med.notes ? `· ${item.med.notes}` : ""}
                    </div>
                    {lowStock && (
                      <div style={{ fontSize: 10, fontWeight: 700, color: P.danger, marginTop: 3 }}>
                        📦 {isUk ? `Залишилось ${meta.stock} — час докупити!` : `Осталось ${meta.stock} — пора докупить!`}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => toggleMedTaken(item.logKey, item.med.id, item.status)}
                    style={{
                      background: isTaken ? P.green : P.card,
                      color: isTaken ? "#fff" : P.text,
                      border: `1.5px solid ${isTaken ? P.green : P.border}`,
                      borderRadius: 12, padding: "8px 14px",
                      fontSize: 13, fontWeight: 700, cursor: "pointer",
                      fontFamily: "inherit", minHeight: 40,
                      display: "flex", alignItems: "center", gap: 4,
                    }}
                  >
                    {isTaken ? `✅ ${T.taken}` : `💊 ${T.take}`}
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "4px 0" }}>
            <div style={{ fontSize: 13, color: P.textMid }}>
              {isUk ? "Немає призначених ліків на сьогодні" : "Нет назначенных лекарств на сегодня"}
            </div>
            <button onClick={() => setActiveTab("meds")} style={{
              background: P.greenLight, border: `1px solid ${P.green}`, borderRadius: 10,
              padding: "8px 12px", fontSize: 12, fontWeight: 700, color: P.green,
              cursor: "pointer", fontFamily: "inherit"
            }}>
              + {isUk ? "Додати ліки" : "Добавить"}
            </button>
          </div>
        )}
      </Card>

      {/* Progress ring card */}
      <Card style={{ display: "flex", alignItems: "center", gap: 16, background: P.greenLight, marginBottom: 12 }}>
        <Ring pct={filled / TOTAL} />
        <div>
          <div style={{ fontSize: 15, fontWeight: 700, color: P.text }}>{T.dailyGoals}</div>
          <div style={{ fontSize: 13, color: P.textMid, marginTop: 2 }}>
            {T.filledOf} {filled} {T.outOf} {TOTAL} {T.indicators}
          </div>
        </div>
      </Card>

      {/* ── PRIMARY VITALS (FOCUS FOR MOM) ── */}
      <SectionLabel style={{ marginTop: 8 }}>{isUk ? "ГОЛОВНІ ПОКАЗНИКИ" : "ОСНОВНЫЕ ПОКАЗАТЕЛИ"}</SectionLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 10 }}>
        <VitalTile icon="❤️" label={T.pressure}
          value={lastBP ? `${lastBP.sys}/${lastBP.dia}` : null} unit={T.pressureUnit}
          sub={lastBP ? `${fmtTime(lastBP.date)}${lastBP.pulse ? ` · ${lastBP.pulse} ${T.pulseUnit}` : ""}` : null} 
          status={bpStatus} onClick={() => openModal("bp")} />
        
        <VitalTile icon="💗" label={T.pulse}
          value={lastPulse ? `${lastPulse.value}` : null} unit={T.pulseUnit}
          sub={lastPulse ? fmtTime(lastPulse.date) : null} status={pulseStatus} onClick={() => openModal("pulse")} />

        <VitalTile icon="🩸" label={T.glucose}
          value={lastGlucose ? `${lastGlucose.value}` : null} unit={T.glucoseUnit}
          sub={lastGlucose ? (lastGlucose.glucoseCtx === "postmeal" ? T.postmeal : T.fasting) : null}
          status={glucoseStatus} onClick={() => openModal("glucose")} />

        <VitalTile icon="😊" label={T.mood}
          value={lastMood && lastMood.date.startsWith(today) 
            ? `${lastMood.value}/10` 
            : cleanSymptom ? cleanSymptom : null}
          unit={lastMood && lastMood.date.startsWith(today) ? T.moodUnit : ""}
          sub={lastMood && lastMood.date.startsWith(today) && cleanSymptom 
            ? cleanSymptom 
            : lastMood ? fmtTime(lastMood.date) : null}
          status={moodStatus} onClick={() => openModal("mood")} />

        <VitalTile icon="⚖️" label={T.weight}
          value={lastWeight ? `${lastWeight.value}` : null}
          unit={bmi ? `${T.bmi} ${bmi}` : T.weightUnit}
          status={weightStatus} onClick={() => openModal("weight")} />
        
        <VitalTile icon="💧" label={T.water}
          value={todayWater > 0 ? todayWater.toFixed(1) : null}
          unit={`${norms.waterGoal} ${T.waterUnit}`}
          status={waterStatus} onClick={() => openModal("water")} />
        
        <VitalTile icon="🌡️" label={T.temp}
          value={lastTemp ? `${lastTemp.value}` : null} unit={T.tempUnit}
          sub={lastTemp ? fmtTime(lastTemp.date) : null}
          status={tempStatus} onClick={() => openModal("temp")} />
        
        <VitalTile icon="🏃" label={T.steps}
          value={todaySteps > 0 ? todaySteps.toLocaleString() : null}
          unit={`/ ${norms.stepsGoal?.toLocaleString()}`}
          status={stepsStatus} onClick={() => openModal("steps")} />
        
        <VitalTile icon="🌙" label={T.sleep}
          value={lastSleep && lastSleep.date.startsWith(today) ? `${lastSleep.value}` : null}
          unit={T.sleepUnit}
          sub={lastSleep && lastSleep.date.startsWith(today) && lastSleep.sleepRem
            ? `REM ${lastSleep.sleepRem}${T.hours} · 🔵${lastSleep.sleepDeep || 0}${T.hours}`
            : lastSleep ? fmtTime(lastSleep.date) : null}
          status={sleepStatus} onClick={() => openModal("sleep")} />
      </div>

      {/* ── SECONDARY VITALS (COLLAPSIBLE TO PREVENT OVERLOAD) ── */}
      {!easyMode && (
        <>
          <button
            onClick={() => setShowExtraVitals(v => !v)}
            style={{
              width: "100%", background: P.card, border: `1px solid ${P.border}`,
              borderRadius: 14, padding: "12px 16px", marginBottom: 12,
              fontSize: 13, fontWeight: 700, color: P.textMid,
              cursor: "pointer", fontFamily: "inherit",
              display: "flex", alignItems: "center", justifyContent: "space-between",
              boxShadow: "0 1px 3px rgba(44,40,37,0.04)"
            }}
          >
            <span>⌚ {showExtraVitals ? T.hideMoreVitals : T.moreVitals} (8)</span>
            <span style={{ fontSize: 14 }}>{showExtraVitals ? "▲" : "▼"}</span>
          </button>

          {showExtraVitals && (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12, animation: "slideUp 0.15s ease" }}>
              <VitalTile icon="🫁" label={T.spo2}
                value={lastSpo2 ? `${lastSpo2.value}` : null} unit={T.spo2Unit}
                sub={lastSpo2 ? fmtTime(lastSpo2.date) : null}
                status={spo2Status} onClick={() => openModal("spo2")} />
              <VitalTile icon="📊" label={T.hrv}
                value={lastHrv ? `${lastHrv.value}` : null} unit={T.hrvUnit}
                sub={lastHrv ? fmtTime(lastHrv.date) : null}
                status={hrvStatus} onClick={() => openModal("hrv")} />
              <VitalTile icon="🌬️" label={T.resp}
                value={(lastResp && lastResp.value != null) ? `${lastResp.value}` : null} unit={T.respUnit}
                sub={lastResp ? fmtTime(lastResp.date) : null}
                status={respStatus} onClick={() => openModal("resp")} />
              <VitalTile icon="🫀" label={T.vo2}
                value={(lastVo2 && lastVo2.value != null) ? `${lastVo2.value}` : null} unit={T.vo2Unit}
                sub={lastVo2 ? fmtTime(lastVo2.date) : null}
                status={vo2Status} onClick={() => openModal("vo2")} />
              <VitalTile icon="💤" label={T.restPulse}
                value={(lastRestPulse && lastRestPulse.value != null) ? `${lastRestPulse.value}` : null} unit={T.restPulseUnit}
                sub={lastRestPulse ? fmtTime(lastRestPulse.date) : null}
                status={restPulseStatus} onClick={() => openModal("restpulse")} />
              <VitalTile icon="🚶" label={T.stability}
                value={(lastStability && lastStability.stabValue)
                  ? (lastStability.stabValue === "ok" ? T.stabOk : lastStability.stabValue === "low" ? T.stabLow : lastStability.stabValue === "verylow" ? T.stabVeryLow : null)
                  : null}
                unit=""
                status={stabStatus} onClick={() => openModal("stability")} />
              <VitalTile icon="🦶" label={T.asym}
                value={(lastAsym && lastAsym.value != null) ? `${lastAsym.value}` : null} unit={T.asymUnit}
                sub={lastAsym ? fmtTime(lastAsym.date) : null}
                status={asymStatus} onClick={() => openModal("asym")} />
              <VitalTile icon="📏" label={T.stepLen}
                value={(lastStepLen && lastStepLen.value != null) ? `${lastStepLen.value}` : null} unit={T.stepLenUnit}
                sub={lastStepLen ? fmtTime(lastStepLen.date) : null}
                status={stepLenStatus} onClick={() => openModal("steplen")} />
            </div>
          )}

          {/* Quick add */}
          <Card style={{ marginBottom: 12 }}>
            <SectionLabel>{T.quickInput}</SectionLabel>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {[
                { label: `❤️ ${T.pressure}`, type: "bp" },
                { label: `🩸 ${T.glucose}`, type: "glucose" },
                { label: `💧 ${T.water}`, type: "water" },
                { label: `⚖️ ${T.weight}`, type: "weight" },
                { label: `🌡️ ${T.temp}`, type: "temp" },
                { label: `😊 ${T.mood}`, type: "mood" },
              ].map(btn => (
                <button key={btn.type} onClick={() => openModal(btn.type)} style={{
                  background: P.bg, border: `1px solid ${P.border}`, borderRadius: 12,
                  padding: "10px 14px", fontSize: 13, fontWeight: 700, color: P.text,
                  cursor: "pointer", fontFamily: "inherit", minHeight: 40,
                }}>{btn.label}</button>
              ))}
            </div>
          </Card>
        </>
      )}

      {/* Weekly summary */}
      <WeeklySummary vitals={vitals} medications={medications} medLogs={medLogs}
        profileId={currentProfile.id} norms={norms} T={T} isUk={isUk} />

      {/* Log */}
      {todayVitals.length > 0 && (
        <Card style={{ marginTop: 12 }}>
          <SectionLabel>{T.lastEntry}</SectionLabel>
          {[...todayVitals].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 8).map((v, i, arr) => {
            const icons = { bp: "❤️", glucose: "🩸", pulse: "💗", water: "💧", sleep: "🌙", weight: "⚖️", temp: "🌡️", spo2: "🫁", hrv: "📊", steps: "🏃", mood: "😊", resp: "🌬️", vo2: "🫀", restpulse: "💤", stability: "🚶", asym: "🦶", steplen: "📏" };
            const vals = {
              bp: `${T.pressure} ${v.sys}/${v.dia}${v.pulse ? `, ${T.pulse}: ${v.pulse}` : ''}`,
              glucose: `${T.glucose} ${v.value} (${v.glucoseCtx === "postmeal" ? T.postmeal : T.fasting})`,
              pulse: `${T.pulse} ${v.value}`,
              water: `${T.water} ${v.value}л`,
              sleep: `${T.sleep} ${v.value}${T.hours}`,
              weight: `${T.weight} ${v.value}кг`,
              temp: `${T.temp} ${v.value}°C`,
              spo2: `SpO₂ ${v.value}%`,
              hrv: `ВСР ${v.value}мс`,
              steps: `${T.steps} ${v.value}`,
              mood: `${T.mood} ${v.value}/10`,
              resp: `${T.resp} ${v.value}`,
              vo2: `${T.vo2} ${v.value}`,
              restpulse: `${T.restPulse} ${v.value}`,
              stability: `${T.stability}: ${v.stabValue === "ok" ? T.stabOk : v.stabValue === "low" ? T.stabLow : v.stabValue === "verylow" ? T.stabVeryLow : "—"}`,
              asym: `${T.asym} ${v.value}%`,
              steplen: `${T.stepLen} ${v.value}см`,
            };
            return (
              <div key={v.id} style={{
                display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "10px 0", borderBottom: i < arr.length - 1 ? `1px solid ${P.border}` : "none",
              }}>
                <div style={{ fontSize: 14, color: P.text, flex: 1, fontWeight: 500 }}>
                  {icons[v.type] || "•"} {vals[v.type] || v.type}
                </div>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ fontSize: 12, color: P.textLight }}>{fmtTime(v.date)}</div>
                  <button onClick={() => {
                    openModal(v.type); setForm({
                      datetime: v.date.slice(0, 16),
                      sys: v.sys, dia: v.dia, pulse: v.pulse,
                      value: v.value, glucoseCtx: v.glucoseCtx,
                      stabValue: v.stabValue,
                      sleepDeep: v.sleepDeep, sleepCore: v.sleepCore,
                      sleepRem: v.sleepRem, sleepAwake: v.sleepAwake,
                      editId: v.id,
                    });
                  }} style={{
                    background: P.bg, border: `1px solid ${P.border}`, borderRadius: 8,
                    cursor: "pointer", color: P.textMid, fontSize: 14,
                    width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center",
                  }}>✏️</button>
                  <button onClick={() => setConfirmDelVital(v.id)} style={{
                    background: P.dangerLight, border: "none", borderRadius: 8,
                    cursor: "pointer", color: P.danger, fontSize: 14,
                    width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center",
                  }}>🗑</button>
                </div>
              </div>
            );
          })}
        </Card>
      )}

      {/* Voice Assistant Confirmation Modal */}
      <Modal open={voiceModal} onClose={() => setVoiceModal(false)} title={isUk ? "Підтвердження" : "Подтверждение"}>
        <div style={{ fontSize: 13, color: P.textMid, marginBottom: 12 }}>
          <b>{isUk ? "Ви сказали:" : "Вы сказали:"}</b> "{voiceText}"
        </div>
        <div style={{ background: P.greenLight, padding: 14, borderRadius: 14, marginBottom: 16 }}>
          <SectionLabel>{isUk ? "Розпізнані дані:" : "Распознанные данные:"}</SectionLabel>
          {parsedData && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, fontSize: 14 }}>
              {parsedData.time && <div><b>{isUk ? "⏰ Час:" : "⏰ Время:"}</b> {parsedData.time}</div>}
              {parsedData.sys && <div><b>{T.pressure}:</b> {parsedData.sys}/{parsedData.dia}</div>}
              {parsedData.pulse && <div><b>{T.pulse}:</b> {parsedData.pulse}</div>}
              {parsedData.glucose && <div><b>{T.glucose}:</b> {parsedData.glucose}</div>}
              {parsedData.water && <div><b>{T.water}:</b> {parsedData.water} л</div>}
              {parsedData.sleep && <div><b>{T.sleep}:</b> {parsedData.sleep} год</div>}
              {parsedData.weight && <div><b>{T.weight}:</b> {parsedData.weight} кг</div>}
              {parsedData.temp && <div><b>{T.temp}:</b> {parsedData.temp} °C</div>}
              {parsedData.steps && <div><b>{T.steps}:</b> {parsedData.steps}</div>}
              {parsedData.spo2 && <div><b>{T.spo2}:</b> {parsedData.spo2} %</div>}
              {parsedData.hrv && <div><b>{T.hrv}:</b> {parsedData.hrv} мс</div>}
              {parsedData.mood && <div><b>{T.mood}:</b> {parsedData.mood}/10</div>}
              {parsedData.resp && <div><b>{T.resp}:</b> {parsedData.resp}</div>}
              {parsedData.vo2 && <div><b>{T.vo2}:</b> {parsedData.vo2}</div>}
              {parsedData.restpulse && <div><b>{T.restPulse}:</b> {parsedData.restpulse}</div>}
              {parsedData.medTaken && <div style={{ gridColumn: 'span 2' }}><b>💊 {T.meds}:</b> {parsedData.medTaken} ({isUk ? "буде відмічено як прийнято" : "будет отмечено как принято"})</div>}
              {parsedData.symptom && <div style={{ gridColumn: 'span 2' }}><b>📝 {isUk ? "Самопочуття / скарги" : "Самочувствие / жалобы"}:</b> {parsedData.symptom}</div>}
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <Btn onClick={() => setVoiceModal(false)} outline color={P.textMid} style={{ flex: 1 }}>{T.cancel}</Btn>
          <Btn onClick={confirmVoiceData} style={{ flex: 1 }}>{T.save}</Btn>
        </div>
      </Modal>

      {/* ══ MODALS ══ */}
      <TodayModals
        modal={modal}
        setModal={setModal}
        form={form}
        setForm={setForm}
        saveVital={saveVital}
        norms={norms}
        T={T}
        isUk={isUk}
        todayWater={todayWater}
        todaySteps={todaySteps}
      />
      {/* Confirm vital delete */}
      <Modal open={!!confirmDelVital} onClose={() => setConfirmDelVital(null)}
        title={isUk ? "Видалити запис?" : "Удалить запись?"}>
        <div style={{ display: "flex", gap: 10 }}>
          <Btn onClick={() => setConfirmDelVital(null)} outline color={P.textMid} style={{ flex: 1 }}>{T.no}</Btn>
          <Btn onClick={() => { deleteVital(confirmDelVital); setConfirmDelVital(null); }} color={P.danger} style={{ flex: 1 }}>{T.yes}</Btn>
        </div>
      </Modal>
    </div>
  );
}

export default TodayScreen;
