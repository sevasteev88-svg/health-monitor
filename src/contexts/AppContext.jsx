import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { sb } from '../services/supabase.js';
import { LANGS, DEFAULT_NORMS } from '../constants/index.js';
import { lsGet, lsSet, hashPin, localDateStr, todayStr } from '../utils/index.js';
import { deleteFromStorage } from '../components/records/recordsConstants.js';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export const AppProvider = ({ children }) => {
  const [session, setSession]       = useState(null);
  const [authLoading, setAuthLoading]= useState(true);
  const [lang, setLangState]        = useState(() => lsGet("hm_lang", "uk"));
  const [easyMode, setEasyModeState]= useState(() => lsGet("hm_easy_mode", false));
  const [medMeta, setMedMetaState]  = useState(() => lsGet("hm_med_meta", {}));
  const [caregiver, setCaregiverState] = useState(() => lsGet("hm_caregiver", { name: "", phone: "" }));
  const [isOnline, setIsOnline]     = useState(() => typeof navigator !== "undefined" ? navigator.onLine : true);
  const [offlineQueue, setOfflineQueue] = useState(() => lsGet("hm_offline_queue", []));
  const [profiles, setProfiles]     = useState([]);
  const [currentProfileId, setCurId]= useState(() => lsGet("hm_cur", null));
  const [vitals, setVitals]         = useState([]);
  const [norms, setNormsState]      = useState(DEFAULT_NORMS);
  const [medications, setMeds]      = useState([]);
  const [medLogs, setMedLogs]       = useState([]);
  const [medRecords, setMedRecords] = useState([]);
  const [activeTab, setActiveTab]   = useState("today");
  const [loading, setLoading]       = useState(true);
  const [loadError, setLoadError]   = useState(false);

  useEffect(() => {
    sb.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setAuthLoading(false);
    });

    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setAuthLoading(false);
      if (!session) {
        setProfiles([]);
        setCurId(null);
        setVitals([]);
        setMeds([]);
        setMedLogs([]);
        setMedRecords([]);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = useCallback(async () => {
    await sb.auth.signOut();
  }, []);

  const T = LANGS[lang];
  const setLang = useCallback((l) => { setLangState(l); lsSet("hm_lang", l); }, []);
  const setEasyMode = useCallback((val) => {
    setEasyModeState(prev => {
      const next = typeof val === "function" ? val(prev) : Boolean(val);
      lsSet("hm_easy_mode", next);
      return next;
    });
  }, []);

  const setMedMetaFor = useCallback((medId, patch) => {
    if (!medId) return;
    setMedMetaState(prev => {
      const next = { ...prev, [medId]: { ...(prev[medId] || {}), ...patch } };
      lsSet("hm_med_meta", next);
      return next;
    });
  }, []);

  const adjustMedStock = useCallback((medId, delta) => {
    if (!medId || !delta) return;
    setMedMetaState(prev => {
      const cur = prev[medId];
      if (!cur || cur.stock == null || cur.stock === "") return prev;
      const nextStock = Math.max(0, Number(cur.stock) + delta);
      const next = { ...prev, [medId]: { ...cur, stock: nextStock } };
      lsSet("hm_med_meta", next);
      return next;
    });
  }, []);

  const setCaregiver = useCallback((val) => {
    setCaregiverState(prev => {
      const next = typeof val === "function" ? val(prev) : val;
      lsSet("hm_caregiver", next);
      return next;
    });
  }, []);

  const enqueueOffline = useCallback((item) => {
    setOfflineQueue(prev => {
      const next = [...prev, item];
      lsSet("hm_offline_queue", next);
      return next;
    });
  }, []);

  const currentProfile = useMemo(() => profiles.find(p => p.id === currentProfileId) || null, [profiles, currentProfileId]);

  const dbToProfile = (r) => ({
    id: r.id, name: r.name, pinHash: r.pin_hash,
    birthDate: r.birth_date, bloodGroup: r.blood_group, heightCm: r.height_cm,
  });
  const dbToVital = (r) => ({
    id: r.id, profileId: r.profile_id, type: r.type, date: r.date,
    sys: r.sys, dia: r.dia, pulse: r.pulse, value: r.value,
    sleepDeep: r.sleep_deep, sleepCore: r.sleep_core,
    sleepRem: r.sleep_rem, sleepAwake: r.sleep_awake,
    glucoseCtx: r.glucose_ctx,
    stabValue: r.stab_value,
  });
  const dbToMed = (r) => ({
    id: r.id, profileId: r.profile_id, name: r.name, dose: r.dose,
    unit: r.unit, times: r.times||[], days: r.days||[],
    color: r.color, notes: r.notes, active: r.active,
  });
  const dbToLog = (r) => ({
    id: r.id, profileId: r.profile_id, medId: r.med_id,
    key: r.log_key, date: r.date, status: r.status,
  });
  const dbToRec = (r) => ({
    id: r.id, profileId: r.profile_id, type: r.type, date: r.date,
    category: r.category, specialty: r.specialty, doctor: r.doctor,
    imgType: r.img_type, bodyPart: r.body_part,
    text: r.text, description: r.description,
    rows: r.rows||[], files: r.files||[], images: r.images||[],
  });
  const dbToNorms = (r) => ({
    sysWarn: r.sys_warn, sysDanger: r.sys_danger,
    diaWarn: r.dia_warn, diaDanger: r.dia_danger,
    pulseMin: r.pulse_min, pulseMax: r.pulse_max,
    waterGoal: r.water_goal, sleepGoal: r.sleep_goal,
    spo2Warn: r.spo2_warn, spo2Danger: r.spo2_danger,
    tempWarn: r.temp_warn, tempDanger: r.temp_danger,
    hrvMin: r.hrv_min, stepsGoal: r.steps_goal, heightCm: r.height_cm,
    glucoseFastWarn: r.glucose_fast_warn, glucoseFastDanger: r.glucose_fast_danger,
    glucosePostWarn: r.glucose_post_warn, glucosePostDanger: r.glucose_post_danger,
    respMin: r.resp_min, respMax: r.resp_max,
    vo2Min: r.vo2_min,
    restPulseMin: r.rest_pulse_min, restPulseMax: r.rest_pulse_max,
    asymWarn: r.asym_warn, stepLenMin: r.step_len_min,
  });

  const loadProfiles = useCallback(async () => {
    if (!session?.user) {
      setProfiles([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(false);
    for (let attempt = 1; attempt <= 3; attempt++) {
      const { data, error } = await sb
        .from("profiles")
        .select("id, name, pin_hash, birth_date, blood_group, height_cm")
        .order("created_at");
      if (!error && data) {
        setProfiles(data.map(dbToProfile));
        setLoading(false);
        return;
      }
      console.error(`loadProfiles attempt ${attempt} failed:`, error);
      if (attempt < 3) {
        await new Promise(res => setTimeout(res, attempt * 2000));
      }
    }
    setLoading(false);
    setLoadError(true);
  }, [session]);

  useEffect(() => {
    if (session?.user) {
      loadProfiles();
    }
  }, [session, loadProfiles]);

  useEffect(() => {
    if (!currentProfileId) return;
    lsSet("hm_cur", currentProfileId);

    // Clear stale data from previous profile immediately
    setVitals([]);
    setMeds([]);
    setMedLogs([]);
    setMedRecords([]);
    setNormsState(DEFAULT_NORMS);

    let cancelled = false;

    const load = async () => {
      // 120 днів охоплюють усі графіки (7/30/90 днів) та щоденні журнали
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - 120);
      const cutoffIso = localDateStr(cutoffDate);

      for (let attempt = 1; attempt <= 3; attempt++) {
        if (cancelled) return;
        const [v, m, ml, mr, n] = await Promise.all([
          sb.from("vitals")
            .select("*")
            .eq("profile_id", currentProfileId)
            .gte("date", cutoffIso)
            .order("date", { ascending: false })
            .limit(2000),
          sb.from("medications")
            .select("*")
            .eq("profile_id", currentProfileId)
            .order("created_at"),
          sb.from("med_logs")
            .select("*")
            .eq("profile_id", currentProfileId)
            .gte("date", cutoffIso),
          sb.from("med_records")
            .select("*")
            .eq("profile_id", currentProfileId)
            .order("date", { ascending: false })
            .limit(200),
          sb.from("norms")
            .select("*")
            .eq("profile_id", currentProfileId)
            .single(),
        ]);
        if (cancelled) return;
        const realError = v.error || m.error || ml.error || mr.error;
        if (!realError) {
          if (v.data)  setVitals(v.data.map(dbToVital));
          if (m.data)  setMeds(m.data.map(dbToMed));
          if (ml.data) setMedLogs(ml.data.map(dbToLog));
          if (mr.data) setMedRecords(mr.data.map(dbToRec));
          if (n.data)  setNormsState(dbToNorms(n.data));
          else         setNormsState(DEFAULT_NORMS);
          return;
        }
        console.error(`load profile data attempt ${attempt} failed:`, realError);
        if (attempt < 3) await new Promise(res => setTimeout(res, attempt * 2000));
      }
    };
    load();
    return () => { cancelled = true; };
  }, [currentProfileId]);

  const addProfile = useCallback(async (data) => {
    const pinH = data.pin ? await hashPin(data.pin) : null;
    const payload = {
      user_id: session?.user?.id || null,
      name: data.name, pin_hash: pinH,
      birth_date: data.birthDate||null,
      blood_group: data.bloodGroup||null,
      height_cm: data.heightCm ? +data.heightCm : null,
    };
    const { data: row, error } = await sb.from("profiles")
      .insert(payload)
      .select("id, name, pin_hash, birth_date, blood_group, height_cm")
      .single();
    if (error) {
      console.error("addProfile error:", error);
      alert("Помилка збереження в базу даних: " + (error.message || JSON.stringify(error)));
      return;
    }
    if (row) {
      const profile = dbToProfile(row);
      setProfiles(ps => [...ps, profile]);
    }
  }, [session]);

  const deleteProfile = useCallback(async (id) => {
    const { error } = await sb.from("profiles").delete().eq("id", id);
    if (error) { console.error("deleteProfile error:", error); return; }
    setProfiles(ps => ps.filter(p => p.id !== id));
    if (currentProfileId === id) setCurId(null);
  }, [currentProfileId]);

  const updateProfile = useCallback(async (id, data) => {
    const payload = {
      name: data.name,
      birth_date: data.birthDate || null,
      blood_group: data.bloodGroup || null,
      height_cm: data.heightCm ? +data.heightCm : null,
    };
    if (data.clearPin) {
      payload.pin_hash = null;
    } else if (data.pin && String(data.pin).length === 4) {
      payload.pin_hash = await hashPin(data.pin);
    }
    const { data: row, error } = await sb.from("profiles")
      .update(payload)
      .eq("id", id)
      .select("id, name, pin_hash, birth_date, blood_group, height_cm")
      .single();
    if (error) {
      console.error("updateProfile error:", error);
      return false;
    }
    if (row) {
      const updated = dbToProfile(row);
      setProfiles(ps => ps.map(p => p.id === id ? updated : p));
    }
    return true;
  }, []);

  const setCurrentProfile = useCallback((id) => setCurId(id), []);

  const addVital = useCallback(async (entry) => {
    if (!entry.profileId || entry.profileId.startsWith("local_")) {
      alert("Помилка: профіль не збережено в базі. Видаліть профіль і створіть знову.");
      return;
    }
    const payload = {
      profile_id: entry.profileId, type: entry.type,
      date: entry.date, sys: entry.sys ?? null, dia: entry.dia ?? null,
      pulse: entry.pulse ?? null, value: entry.value ?? null,
      sleep_deep: entry.sleepDeep ?? null, sleep_core: entry.sleepCore ?? null,
      sleep_rem: entry.sleepRem ?? null, sleep_awake: entry.sleepAwake ?? null,
      glucose_ctx: entry.glucoseCtx ?? null,
      stab_value: entry.stabValue ?? null,
    };

    const queueLocally = () => {
      const tempId = `offline_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      enqueueOffline({ kind: "vital", tempId, entry });
      setVitals(vs => [{ ...entry, id: tempId }, ...vs]);
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueLocally();
      return;
    }

    try {
      const { data: row, error } = await sb.from("vitals").insert(payload).select().single();
      if (error) {
        if (/fetch|network/i.test(error.message || "")) {
          queueLocally();
        } else {
          console.error("addVital error:", error);
        }
        return;
      }
      if (row) setVitals(vs => [dbToVital(row), ...vs]);
    } catch (err) {
      console.warn("addVital offline fallback:", err);
      queueLocally();
    }
  }, [enqueueOffline]);

  const deleteVital = useCallback(async (id) => {
    const { error } = await sb.from("vitals").delete().eq("id", id);
    if (error) { console.error("deleteVital error:", error); return; }
    setVitals(vs => vs.filter(v => v.id !== id));
  }, []);

  const updateVital = useCallback(async (id, data) => {
    const payload = {};
    if (data.sys   !== undefined) payload.sys   = data.sys;
    if (data.dia   !== undefined) payload.dia   = data.dia;
    if (data.pulse !== undefined) payload.pulse = data.pulse;
    if (data.value !== undefined) payload.value = data.value;
    if (data.date  !== undefined) payload.date  = data.date;
    if (data.sleepDeep  !== undefined) payload.sleep_deep  = data.sleepDeep;
    if (data.sleepCore  !== undefined) payload.sleep_core  = data.sleepCore;
    if (data.sleepRem   !== undefined) payload.sleep_rem   = data.sleepRem;
    if (data.sleepAwake !== undefined) payload.sleep_awake = data.sleepAwake;
    if (data.glucoseCtx !== undefined) payload.glucose_ctx = data.glucoseCtx;
    if (data.stabValue  !== undefined) payload.stab_value  = data.stabValue;
    const { data: row, error } = await sb.from("vitals").update(payload).eq("id", id).select().single();
    if (error) { console.error("updateVital error:", error); return; }
    if (row) setVitals(vs => vs.map(v => v.id === id ? dbToVital(row) : v));
  }, []);

  const addMedication = useCallback(async (data) => {
    const { data: row, error } = await sb.from("medications").insert({
      profile_id: data.profileId, name: data.name, dose: data.dose,
      unit: data.unit, times: data.times, days: data.days,
      color: data.color, notes: data.notes||null, active: true,
    }).select().single();
    if (error) { console.error("addMedication error:", error); return null; }
    if (row) {
      setMeds(ms => [...ms, dbToMed(row)]);
      return row.id;
    }
    return null;
  }, []);

  const deleteMedication = useCallback(async (id) => {
    const { error } = await sb.from("medications").delete().eq("id", id);
    if (error) { console.error("deleteMedication error:", error); return; }
    setMeds(ms => ms.filter(m => m.id !== id));
  }, []);

  const updateMedication = useCallback(async (id, data) => {
    const { data: row, error } = await sb.from("medications").update({
      name: data.name,
      dose: data.dose,
      unit: data.unit,
      times: data.times,
      days: data.days,
      color: data.color,
      notes: data.notes || null,
    }).eq("id", id).select().single();
    if (error) { console.error("updateMedication error:", error); return false; }
    if (row) setMeds(ms => ms.map(m => m.id === id ? dbToMed(row) : m));
    return true;
  }, []);

  const toggleMedication = useCallback(async (id) => {
    const med = medications.find(m => m.id === id);
    if (!med) return;
    const { error } = await sb.from("medications").update({ active: !med.active }).eq("id", id);
    if (error) { console.error("toggleMedication error:", error); return; }
    setMeds(ms => ms.map(m => m.id === id ? {...m, active: !m.active} : m));
  }, [medications]);

  const addMedLog = useCallback(async (entry) => {
    const existing = medLogs.find(l => l.key === entry.key);
    const prevStatus = existing?.status || null;
    const nextStatus = entry.status || null;

    const applyStockDelta = () => {
      if (prevStatus !== "taken" && nextStatus === "taken") {
        adjustMedStock(entry.medId, -1);
      } else if (prevStatus === "taken" && nextStatus !== "taken") {
        adjustMedStock(entry.medId, 1);
      }
    };

    const queueLocally = () => {
      enqueueOffline({ kind: "med_log", entry });
      applyStockDelta();
      if (existing) {
        setMedLogs(ls2 => ls2.map(l => l.key === entry.key ? { ...l, status: entry.status } : l));
      } else {
        setMedLogs(ls2 => [...ls2, { ...entry, id: `offline_${Date.now()}` }]);
      }
    };

    if (typeof navigator !== "undefined" && !navigator.onLine) {
      queueLocally();
      return;
    }

    try {
      if (existing) {
        const { error } = await sb.from("med_logs").update({ status: entry.status }).eq("id", existing.id);
        if (error) {
          if (/fetch|network/i.test(error.message || "")) queueLocally();
          else console.error("addMedLog update error:", error);
          return;
        }
        applyStockDelta();
        setMedLogs(ls2 => ls2.map(l => l.key === entry.key ? {...l, status: entry.status} : l));
      } else {
        const { data: row, error } = await sb.from("med_logs").insert({
          profile_id: entry.profileId, med_id: entry.medId,
          log_key: entry.key, date: entry.date, status: entry.status,
        }).select().single();
        if (error) {
          if (/fetch|network/i.test(error.message || "")) queueLocally();
          else console.error("addMedLog insert error:", error);
          return;
        }
        applyStockDelta();
        if (row) setMedLogs(ls2 => [...ls2, dbToLog(row)]);
      }
    } catch (err) {
      console.warn("addMedLog offline fallback:", err);
      queueLocally();
    }
  }, [medLogs, adjustMedStock, enqueueOffline]);

  const setNorms = useCallback(async (n) => {
    const payload = {
      profile_id: currentProfileId,
      sys_warn: n.sysWarn, sys_danger: n.sysDanger,
      dia_warn: n.diaWarn, dia_danger: n.diaDanger,
      pulse_min: n.pulseMin, pulse_max: n.pulseMax,
      water_goal: n.waterGoal, sleep_goal: n.sleepGoal,
      spo2_warn: n.spo2Warn, spo2_danger: n.spo2Danger,
      temp_warn: n.tempWarn, temp_danger: n.tempDanger,
      hrv_min: n.hrvMin, steps_goal: n.stepsGoal, height_cm: n.heightCm,
      glucose_fast_warn: n.glucoseFastWarn, glucose_fast_danger: n.glucoseFastDanger,
      glucose_post_warn: n.glucosePostWarn, glucose_post_danger: n.glucosePostDanger,
      resp_min: n.respMin, resp_max: n.respMax,
      vo2_min: n.vo2Min,
      rest_pulse_min: n.restPulseMin, rest_pulse_max: n.restPulseMax,
      asym_warn: n.asymWarn, step_len_min: n.stepLenMin,
    };
    const { error } = await sb.from("norms").upsert(payload, { onConflict: "profile_id" });
    if (error) { console.error("setNorms error:", error); return; }
    setNormsState(n);
  }, [currentProfileId]);

  const addMedRecord = useCallback(async (data) => {
    const { data: row, error } = await sb.from("med_records").insert({
      profile_id: data.profileId, type: data.type, date: data.date,
      category: data.category||null, specialty: data.specialty||null,
      doctor: data.doctor||null, img_type: data.imgType||null,
      body_part: data.bodyPart||null, text: data.text||null,
      description: data.description||null,
      rows: data.rows||[], files: data.files||[], images: data.images||[],
    }).select().single();
    if (error) { console.error("addMedRecord error:", error); return; }
    if (row) setMedRecords(rs => [dbToRec(row), ...rs]);
  }, []);

  const updateMedRecord = useCallback(async (id, data) => {
    const payload = {};
    if (data.rows  !== undefined) payload.rows   = data.rows;
    if (data.text  !== undefined) payload.text   = data.text;
    if (data.files !== undefined) payload.files  = data.files;
    const { error } = await sb.from("med_records").update(payload).eq("id", id);
    if (error) { console.error("updateMedRecord error:", error); return; }
    setMedRecords(rs => rs.map(r => r.id === id ? {...r, ...data} : r));
  }, []);

  const deleteMedRecord = useCallback(async (id) => {
    const rec = medRecords.find(r => r.id === id);
    const { error } = await sb.from("med_records").delete().eq("id", id);
    if (error) { console.error("deleteMedRecord error:", error); return; }
    if (rec) {
      const storagePaths = [...(rec.files || []), ...(rec.images || [])]
        .map(item => item?.path)
        .filter(Boolean);
      if (storagePaths.length > 0) {
        await Promise.allSettled(storagePaths.map(p => deleteFromStorage(p)));
      }
    }
    setMedRecords(rs => rs.filter(r => r.id !== id));
  }, [medRecords]);

  const importProfileBackup = useCallback(async (backup) => {
    if (!backup || typeof backup !== "object" || !currentProfileId) {
      throw new Error("Невірний формат файлу або профіль не обрано");
    }

    let vitalsAdded = 0;
    let medsAdded = 0;
    let recordsAdded = 0;

    if (backup.norms && typeof backup.norms === "object") {
      await setNorms({ ...DEFAULT_NORMS, ...backup.norms });
    }

    if (backup.medMeta && typeof backup.medMeta === "object") {
      setMedMetaState(prev => {
        const next = { ...prev, ...backup.medMeta };
        lsSet("hm_med_meta", next);
        return next;
      });
    }

    // Import vitals in batches of 50 with deduplication
    if (Array.isArray(backup.vitals) && backup.vitals.length > 0) {
      const existingVitalKeys = new Set(vitals.map(v => `${v.type}|${v.date}`));
      const toInsert = backup.vitals
        .filter(v => v && v.type && v.date && !existingVitalKeys.has(`${v.type}|${v.date}`))
        .map(v => ({
          profile_id: currentProfileId,
          type: v.type,
          date: v.date,
          sys: v.sys ?? null,
          dia: v.dia ?? null,
          pulse: v.pulse ?? null,
          value: v.value ?? null,
          sleep_deep: v.sleepDeep ?? null,
          sleep_core: v.sleepCore ?? null,
          sleep_rem: v.sleepRem ?? null,
          sleep_awake: v.sleepAwake ?? null,
          glucose_ctx: v.glucoseCtx ?? null,
          stab_value: v.stabValue ?? null,
        }));

      const insertedVitals = [];
      for (let i = 0; i < toInsert.length; i += 50) {
        const chunk = toInsert.slice(i, i + 50);
        const { data: rows, error } = await sb.from("vitals").insert(chunk).select();
        if (error) {
          console.error("import vitals error:", error);
          continue;
        }
        if (rows) {
          insertedVitals.push(...rows.map(dbToVital));
          vitalsAdded += rows.length;
        }
      }
      if (insertedVitals.length > 0) {
        setVitals(vs => [...insertedVitals, ...vs]);
      }
    }

    // Import medications with deduplication
    if (Array.isArray(backup.medications) && backup.medications.length > 0) {
      const existingMedKeys = new Set(
        medications.map(m => `${String(m.name || "").trim().toLowerCase()}|${m.dose}|${m.unit}`)
      );
      const toInsertMeds = backup.medications
        .filter(m => m && m.name && !existingMedKeys.has(`${String(m.name).trim().toLowerCase()}|${m.dose}|${m.unit}`))
        .map(m => ({
          profile_id: currentProfileId,
          name: m.name,
          dose: m.dose ?? "",
          unit: m.unit ?? "мг",
          times: Array.isArray(m.times) ? m.times : [],
          days: Array.isArray(m.days) ? m.days : [],
          color: m.color || "#7BAE8A",
          notes: m.notes || null,
          active: m.active !== false,
        }));
      if (toInsertMeds.length > 0) {
        const { data: rows, error } = await sb.from("medications").insert(toInsertMeds).select();
        if (error) {
          console.error("import medications error:", error);
        } else if (rows) {
          medsAdded = rows.length;
          setMeds(ms => [...ms, ...rows.map(dbToMed)]);
        }
      }
    }

    // Import medRecords with deduplication
    if (Array.isArray(backup.medRecords) && backup.medRecords.length > 0) {
      const recKey = (r) => `${r.type}|${r.date}|${r.category || r.specialty || r.bodyPart || (r.text || "").slice(0, 30)}`;
      const existingRecKeys = new Set(medRecords.map(recKey));
      const toInsertRecs = backup.medRecords
        .filter(r => r && r.type && r.date && !existingRecKeys.has(recKey(r)))
        .map(r => ({
          profile_id: currentProfileId,
          type: r.type,
          date: r.date,
          category: r.category || null,
          specialty: r.specialty || null,
          doctor: r.doctor || null,
          img_type: r.imgType || null,
          body_part: r.bodyPart || null,
          text: r.text || null,
          description: r.description || null,
          rows: Array.isArray(r.rows) ? r.rows : [],
          files: Array.isArray(r.files) ? r.files : [],
          images: Array.isArray(r.images) ? r.images : [],
        }));
      if (toInsertRecs.length > 0) {
        const { data: rows, error } = await sb.from("med_records").insert(toInsertRecs).select();
        if (error) {
          console.error("import medRecords error:", error);
        } else if (rows) {
          recordsAdded = rows.length;
          setMedRecords(rs => [...rows.map(dbToRec), ...rs]);
        }
      }
    }

    return { vitalsAdded, medsAdded, recordsAdded };
  }, [currentProfileId, vitals, medications, medRecords, setNorms]);

  const syncOfflineQueue = useCallback(async () => {
    const queue = lsGet("hm_offline_queue", []);
    if (!queue.length) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;

    const remaining = [];
    for (const item of queue) {
      try {
        if (item.kind === "vital") {
          const e = item.entry;
          const { data: row, error } = await sb.from("vitals").insert({
            profile_id: e.profileId, type: e.type, date: e.date,
            sys: e.sys ?? null, dia: e.dia ?? null, pulse: e.pulse ?? null, value: e.value ?? null,
            sleep_deep: e.sleepDeep ?? null, sleep_core: e.sleepCore ?? null,
            sleep_rem: e.sleepRem ?? null, sleep_awake: e.sleepAwake ?? null,
            glucose_ctx: e.glucoseCtx ?? null, stab_value: e.stabValue ?? null,
          }).select().single();
          if (error) {
            remaining.push(item);
          } else if (row) {
            const realVital = dbToVital(row);
            setVitals(vs => vs.map(v => v.id === item.tempId ? realVital : v));
          }
        } else if (item.kind === "med_log") {
          const e = item.entry;
          const { data: existing } = await sb.from("med_logs")
            .select("id")
            .eq("log_key", e.key)
            .maybeSingle();
          if (existing?.id) {
            const { error } = await sb.from("med_logs").update({ status: e.status }).eq("id", existing.id);
            if (error) remaining.push(item);
          } else {
            const { data: row, error } = await sb.from("med_logs").insert({
              profile_id: e.profileId, med_id: e.medId,
              log_key: e.key, date: e.date, status: e.status,
            }).select().single();
            if (error) remaining.push(item);
            else if (row) {
              setMedLogs(ls2 => ls2.map(l => l.key === e.key ? dbToLog(row) : l));
            }
          }
        }
      } catch {
        remaining.push(item);
      }
    }
    lsSet("hm_offline_queue", remaining);
    setOfflineQueue(remaining);
  }, []);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncOfflineQueue();
    };
    const handleOffline = () => setIsOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    if (typeof navigator !== "undefined" && navigator.onLine) {
      syncOfflineQueue();
    }
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [syncOfflineQueue]);

  const sentNotifsRef = useRef(new Set());

  useEffect(() => {
    if (typeof Notification === "undefined" || Notification.permission !== "granted") return;
    const check = () => {
      const now = new Date();
      const timeNow = now.toTimeString().slice(0,5);
      const todayD  = todayStr();
      const todayDow= now.getDay();
      medications.filter(m => m.profileId===currentProfileId && m.active!==false)
        .forEach(med => {
          const days2 = med.days?.length>0 ? med.days.map(Number) : [0,1,2,3,4,5,6];
          if (!days2.includes(todayDow)) return;
          (med.times||[]).forEach(t => {
            if (t===timeNow) {
              const logKey = `${med.id}_${todayD}_${t}`;
              if (!sentNotifsRef.current.has(logKey) && !medLogs.find(l=>l.key===logKey)) {
                sentNotifsRef.current.add(logKey);
                new Notification(`💊 ${med.name}`, { body:`${med.dose} ${med.unit}`, icon:"/icon-192.png" });
              }
            }
          });
        });
    };
    const iv = setInterval(check, 30000);
    return () => clearInterval(iv);
  }, [medications, medLogs, currentProfileId]);

  const ctx = useMemo(() => ({
    session, authLoading, signOut,
    lang, setLang, T, loading, loadError, setLoading, loadProfiles,
    easyMode, setEasyMode,
    medMeta, setMedMetaFor, adjustMedStock,
    caregiver, setCaregiver,
    isOnline, pendingSyncCount: offlineQueue.length, syncOfflineQueue,
    profiles, currentProfile, addProfile, updateProfile, deleteProfile, setCurrentProfile,
    vitals, addVital, deleteVital, updateVital,
    norms, setNorms,
    medications, addMedication, updateMedication, deleteMedication, toggleMedication,
    medLogs, addMedLog,
    medRecords, addMedRecord, updateMedRecord, deleteMedRecord,
    importProfileBackup,
    activeTab, setActiveTab
  }), [session, authLoading, signOut, lang, setLang, T, loading, loadError, setLoading, loadProfiles, easyMode, setEasyMode, medMeta, setMedMetaFor, adjustMedStock, caregiver, setCaregiver, isOnline, offlineQueue.length, syncOfflineQueue, profiles, currentProfile, addProfile, updateProfile, deleteProfile, setCurrentProfile, vitals, addVital, deleteVital, updateVital, norms, setNorms, medications, addMedication, updateMedication, deleteMedication, toggleMedication, medLogs, addMedLog, medRecords, addMedRecord, updateMedRecord, deleteMedRecord, importProfileBackup, activeTab, setActiveTab]);

  return <AppCtx.Provider value={ctx}>{children}</AppCtx.Provider>;
};
