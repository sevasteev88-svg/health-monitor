import React, { useState, useEffect } from 'react';
import { P } from '../constants/index.js';
import { Card, Btn, Badge, SectionLabel, Modal, Field } from '../components/ui/index.jsx';
import { localDateStr } from '../utils/index.js';
import { useApp } from '../contexts/AppContext.jsx';
import { generateExcel, generatePDF } from '../utils/generators.js';
import { generateDoctorSummary } from '../services/gemini.js';

const NormRow = ({ label, field, min, max, step = 1, editing, localNorms, setLocalNorms, norms }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderBottom: `1px solid ${P.border}` }}>
    <div style={{ fontSize: 13, color: P.text }}>{label}</div>
    {editing ? (
      <input type="number" value={localNorms[field]} min={min} max={max} step={step}
        onChange={e => setLocalNorms(n => ({ ...n, [field]: +e.target.value }))}
        style={{ width: 72, padding: "4px 8px", borderRadius: 8, border: `1px solid ${P.border}`, fontSize: 13, color: P.text, textAlign: "center", fontFamily: "inherit" }} />
    ) : (
      <Badge label={String(norms[field])} color={P.green} bg={P.greenLight} />
    )}
  </div>
);

export function SettingsScreen() {
  const { session, signOut, currentProfile, profiles, setCurrentProfile, norms, setNorms,
          lang, setLang, T, easyMode, setEasyMode, importProfileBackup,
          caregiver, setCaregiver, medMeta,
          vitals, medications, medLogs, medRecords } = useApp();
  const isUk = lang === "uk";
  const [editing, setEditing]       = useState(false);
  const [localNorms, setLocalNorms] = useState({ ...norms });
  const [exportPeriod, setExportPeriod] = useState(30);
  const [showAppleHealth, setShowAppleHealth] = useState(false);
  const [importing, setImporting]   = useState(false);
  const [importMsg, setImportMsg]   = useState(null);
  const [aiLoading, setAiLoading]   = useState(false);
  const [aiText, setAiText]         = useState("");
  const [aiModal, setAiModal]       = useState(false);
  const [aiCopied, setAiCopied]     = useState(false);
  const [cgSaved, setCgSaved]       = useState(false);

  useEffect(() => {
    setLocalNorms({ ...norms });
    setEditing(false);
  }, [norms, currentProfile?.id]);

  const saveNorms = () => { setNorms(localNorms); setEditing(false); };

  const handleExport = () => {
    generatePDF({
      profile: currentProfile,
      vitals, medications, medLogs, medRecords,
      norms, days: exportPeriod, lang,
    });
  };

  // Stats counters
  const myVitals  = vitals.filter(v => v.profileId === currentProfile.id);
  const myMeds    = medications.filter(m => m.profileId === currentProfile.id);
  const myRecords = medRecords.filter(r => r.profileId === currentProfile.id);

  return (
    <div>
      <div style={{ fontSize: 18, fontWeight: 700, color: P.text, marginBottom: 14 }}>{T.settings}</div>

      {/* Language */}
      <SectionLabel>{T.language}</SectionLabel>
      <Card style={{ display: "flex", gap: 8, marginBottom: 14 }}>
        {["uk", "ru"].map(l => (
          <button key={l} onClick={() => setLang(l)} style={{
            flex: 1, background: lang === l ? P.green : P.bg,
            color: lang === l ? "#fff" : P.textMid,
            border: `1px solid ${lang === l ? P.green : P.border}`,
            borderRadius: 10, padding: "8px", fontSize: 13, fontWeight: 700,
            cursor: "pointer", fontFamily: "inherit",
          }}>{l === "uk" ? "🇺🇦 Українська" : "🇷🇺 Русский"}</button>
        ))}
      </Card>

      {/* Easy Mode */}
      <SectionLabel>{isUk ? "ЗРУЧНІСТЬ" : "УДОБСТВО"}</SectionLabel>
      <Card style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 14 }}>
        <div style={{ fontSize: 24 }}>👵</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: P.text }}>
            {isUk ? "Простий режим (великий шрифт)" : "Простой режим (крупный шрифт)"}
          </div>
          <div style={{ fontSize: 11, color: P.textMid, marginTop: 2, lineHeight: 1.4 }}>
            {isUk
              ? "Збільшує текст і кнопки та ховає зайві датчики на головному екрані"
              : "Увеличивает текст и кнопки и скрывает лишние датчики на главном экране"}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setEasyMode(e => !e)}
          style={{
            background: easyMode ? P.green : P.border,
            color: easyMode ? "#fff" : P.textMid,
            border: "none", borderRadius: 20, padding: "8px 14px",
            fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", flexShrink: 0,
          }}
        >
          {easyMode ? (isUk ? "Увімкнено" : "Включён") : (isUk ? "Вимкнено" : "Выключен")}
        </button>
      </Card>

      {/* Profile switch */}
      <SectionLabel>{T.profiles}</SectionLabel>
      <Card style={{ marginBottom: 14 }}>
        {profiles.map((p, i) => (
          <div key={p.id} onClick={() => setCurrentProfile(p.id)} style={{
            display: "flex", alignItems: "center", gap: 12,
            padding: "8px 0", borderBottom: i < profiles.length - 1 ? `1px solid ${P.border}` : "none",
            cursor: "pointer",
          }}>
            <div style={{
              width: 34, height: 34, borderRadius: "50%",
              background: i % 2 === 0 ? P.roseLight : P.greenLight,
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16,
            }}>{i % 2 === 0 ? "👩" : "👨‍⚕️"}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: P.text }}>{p.name}</div>
              {p.bloodGroup && <div style={{ fontSize: 11, color: P.textMid }}>🩸 {p.bloodGroup}</div>}
            </div>
            {currentProfile?.id === p.id && (
              <div style={{ width: 8, height: 8, borderRadius: "50%", background: P.green }} />
            )}
          </div>
        ))}
      </Card>

      {/* Stats */}
      <SectionLabel>{isUk ? "СТАТИСТИКА ПРОФІЛЮ" : "СТАТИСТИКА ПРОФИЛЯ"}</SectionLabel>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginBottom: 14 }}>
        {[
          { icon: "💗", label: isUk ? "Вимірювань" : "Измерений", val: myVitals.length },
          { icon: "💊", label: isUk ? "Препаратів" : "Препаратов", val: myMeds.length },
          { icon: "🗂️", label: isUk ? "Записів" : "Записей",    val: myRecords.length },
        ].map(s => (
          <Card key={s.label} style={{ textAlign: "center", padding: "12px 8px" }}>
            <div style={{ fontSize: 20 }}>{s.icon}</div>
            <div style={{ fontSize: 20, fontWeight: 800, color: P.text }}>{s.val}</div>
            <div style={{ fontSize: 9, color: P.textLight, fontWeight: 600 }}>{s.label}</div>
          </Card>
        ))}
      </div>

      {/* Apple Health Setup */}
      <SectionLabel>APPLE HEALTH</SectionLabel>
      <Btn onClick={() => setShowAppleHealth(true)} color={P.bg} style={{ width: "100%", padding: "12px", border: `2px solid ${P.green}`, color: P.text, marginBottom: 14 }}>
        🍏 {isUk ? "Налаштувати авто-синхронізацію" : "Настроить авто-синхронизацию"}
      </Btn>

      {/* Norms */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <SectionLabel style={{ margin: 0 }}>{isUk ? "НОРМИ ПОКАЗНИКІВ" : "НОРМЫ ПОКАЗАТЕЛЕЙ"}</SectionLabel>
        <button onClick={() => editing ? saveNorms() : setEditing(true)} style={{
          background: editing ? P.green : P.bg, color: editing ? "#fff" : P.textMid,
          border: `1px solid ${editing ? P.green : P.border}`,
          borderRadius: 8, padding: "4px 12px", fontSize: 11,
          fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
        }}>{editing ? (isUk ? "💾 Зберегти" : "💾 Сохранить") : (isUk ? "✏️ Редагувати" : "✏️ Редактировать")}</button>
      </div>
      <Card>
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`❤️ ${isUk?"Тиск warn (систола)":"Давление warn (систола)"}`}   field="sysWarn"   min={100} max={200} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`❤️ ${isUk?"Тиск danger (систола)":"Давление danger (систола)"}`} field="sysDanger"  min={110} max={220} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`❤️ ${isUk?"Тиск warn (діастола)":"Давление warn (диастола)"}`}  field="diaWarn"   min={60}  max={130} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`❤️ ${isUk?"Тиск danger (діастола)":"Давление danger (диастола)"}`} field="diaDanger" min={70} max={140} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`💗 ${isUk?"Пульс мін":"Пульс мин"}`}  field="pulseMin"  min={30} max={80} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`💗 ${isUk?"Пульс макс":"Пульс макс"}`} field="pulseMax"  min={80} max={200} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`💧 ${isUk?"Норма води (л)":"Норма воды (л)"}`} field="waterGoal" min={1} max={4} step={0.5} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🌙 ${isUk?"Норма сну (год)":"Норма сна (ч)"}`} field="sleepGoal" min={4} max={12} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🫁 SpO₂ warn (%)`}  field="spo2Warn"   min={88} max={99} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🫁 SpO₂ danger (%)`} field="spo2Danger" min={80} max={95} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🌡️ ${isUk?"Темп. warn (°C)":"Темп. warn (°C)"}`}   field="tempWarn"   min={36} max={38} step={0.1} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🌡️ ${isUk?"Темп. danger (°C)":"Темп. danger (°C)"}`} field="tempDanger" min={37} max={40} step={0.1} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`📊 ${isUk?"ВСР мін (мс)":"ВСР мин (мс)"}`}     field="hrvMin"     min={5}  max={100} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🏃 ${isUk?"Кроки (ціль)":"Шаги (цель)"}`}     field="stepsGoal"  min={3000} max={20000} step={500} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🩸 ${isUk?"Цукор натще warn":"Сахар натощак warn"}`}   field="glucoseFastWarn"   min={4} max={8}  step={0.1} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🩸 ${isUk?"Цукор натще danger":"Сахар натощак danger"}`} field="glucoseFastDanger" min={5} max={10} step={0.1} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🩸 ${isUk?"Цукор після їди warn":"Сахар после еды warn"}`}   field="glucosePostWarn"   min={6}  max={11} step={0.1} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🩸 ${isUk?"Цукор після їди danger":"Сахар после еды danger"}`} field="glucosePostDanger" min={9}  max={15} step={0.1} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`📏 ${isUk?"Зріст (см)":"Рост (см)"}`}         field="heightCm"   min={100} max={220} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🌬️ ${isUk?"Дихання мін":"Дыхание мин"}`}      field="respMin"    min={6}  max={16} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🌬️ ${isUk?"Дихання макс":"Дыхание макс"}`}    field="respMax"    min={16} max={30} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🫀 ${isUk?"VO₂max мін":"VO₂max мин"}`}         field="vo2Min"     min={10} max={40} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`💤 ${isUk?"Пульс спокою мін":"Пульс покоя мин"}`} field="restPulseMin" min={40} max={70} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`💤 ${isUk?"Пульс спокою макс":"Пульс покоя макс"}`} field="restPulseMax" min={60} max={100} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`🦶 ${isUk?"Асиметрія warn (%)":"Асимметрия warn (%)"}`} field="asymWarn" min={2} max={10} />
        <NormRow editing={editing} localNorms={localNorms} setLocalNorms={setLocalNorms} norms={norms} label={`📏 ${isUk?"Довжина кроку мін (см)":"Длина шага мин (см)"}`} field="stepLenMin" min={30} max={80} />
      </Card>


      {/* PDF Export */}
      <SectionLabel style={{ marginTop: 14 }}>{isUk ? "ЕКСПОРТ PDF" : "ЭКСПОРТ PDF"}</SectionLabel>
      <Card>
        <div style={{ fontSize: 13, fontWeight: 600, color: P.text, marginBottom: 10 }}>
          📄 {isUk ? "Медичний звіт" : "Медицинский отчёт"}
        </div>
        {/* Period selector */}
        <div style={{ fontSize: 11, color: P.textMid, marginBottom: 8 }}>
          {isUk ? "Оберіть період:" : "Выберите период:"}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6, marginBottom: 14 }}>
          {[
            { v: 7,  label: isUk ? "7 днів"   : "7 дней" },
            { v: 30, label: isUk ? "30 днів"  : "30 дней" },
            { v: 90, label: isUk ? "3 місяці" : "3 месяца" },
            { v: 0,  label: isUk ? "Всі дані" : "Все данные" },
          ].map(p => (
            <button key={p.v} onClick={() => setExportPeriod(p.v)} style={{
              background: exportPeriod === p.v ? P.text : P.bg,
              color: exportPeriod === p.v ? "#fff" : P.textMid,
              border: `1px solid ${exportPeriod === p.v ? P.text : P.border}`,
              borderRadius: 10, padding: "8px 4px", fontSize: 10,
              fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
            }}>{p.label}</button>
          ))}
        </div>
        {/* What's included */}
        <div style={{ background: P.bg, borderRadius: 10, padding: "10px 12px", marginBottom: 12 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: P.textMid, marginBottom: 6 }}>
            {isUk ? "ЗВІТ МІСТИТЬ:" : "ОТЧЁТ ВКЛЮЧАЕТ:"}
          </div>
          {[
            `💗 ${isUk?"Показники":"Показатели"}: ${myVitals.length}`,
            `💊 ${isUk?"Препарати":"Препараты"}: ${myMeds.length}`,
            `🩸 ${isUk?"Аналізи":"Анализы"}: ${myRecords.filter(r=>r.type==="lab").length}`,
            `👨‍⚕️ ${isUk?"Заключення":"Заключения"}: ${myRecords.filter(r=>r.type==="doc").length}`,
            `🔬 ${isUk?"Знімки":"Снимки"}: ${myRecords.filter(r=>r.type==="img").length}`,
          ].map(item => (
            <div key={item} style={{ fontSize: 11, color: P.text, padding: "2px 0" }}>{item}</div>
          ))}
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <Btn onClick={handleExport} style={{ flex: 1, padding: "12px" }}>
            📄 {isUk ? "PDF звіт" : "PDF отчёт"}
          </Btn>
          <Btn onClick={() => generateExcel({ profile: currentProfile, vitals, medications, medLogs, medRecords, norms, days: exportPeriod, lang })}
            color={P.sand} style={{ flex: 1, padding: "12px" }}>
            📊 {isUk ? "Excel таблиця" : "Excel таблица"}
          </Btn>
        </div>
        <Btn
          outline
          color={P.green}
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
                days: exportPeriod || 30,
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
          style={{ width: "100%", marginTop: 8, padding: "10px" }}
        >
          {aiLoading ? "⏳ ..." : `🤖 ${isUk ? "AI-резюме для лікаря" : "AI-резюме для врача"}`}
        </Btn>
        <div style={{ fontSize: 10, color: P.textLight, marginTop: 8, textAlign: "center" }}>
          {isUk
            ? "PDF → нова вкладка → Зберегти як PDF · Excel → завантажується файл .xlsx"
            : "PDF → новая вкладка → Сохранить как PDF · Excel → скачивается файл .xlsx"}
        </div>
      </Card>

      {/* Caregiver Contact */}
      <SectionLabel style={{ marginTop: 14 }}>{isUk ? "КОНТАКТ БЛИЗЬКОЇ ЛЮДИНИ" : "КОНТАКТ БЛИЗКОГО ЧЕЛОВЕКА"}</SectionLabel>
      <Card>
        <div style={{ fontSize: 11, color: P.textMid, marginBottom: 10, lineHeight: 1.45 }}>
          {isUk
            ? "Використовується для швидкого дзвінка або тривожного звіту при критичних показниках."
            : "Используется для быстрого звонка или тревожного отчёта при критических показателях."}
        </div>
        <Field
          label={isUk ? "Ім'я (напр. Син / Донька)" : "Имя (напр. Сын / Дочь)"}
          value={caregiver?.name || ""}
          onChange={v => { setCgSaved(false); setCaregiver(c => ({ ...c, name: v })); }}
          placeholder={isUk ? "Олексій" : "Алексей"}
        />
        <Field
          label={isUk ? "Телефон" : "Телефон"}
          type="tel"
          value={caregiver?.phone || ""}
          onChange={v => { setCgSaved(false); setCaregiver(c => ({ ...c, phone: v })); }}
          placeholder="+380..."
        />
        <Btn
          onClick={() => { setCgSaved(true); setTimeout(() => setCgSaved(false), 2000); }}
          style={{ width: "100%", padding: "10px" }}
        >
          {cgSaved ? (isUk ? "✅ Збережено" : "✅ Сохранено") : (isUk ? "💾 Зберегти контакт" : "💾 Сохранить контакт")}
        </Btn>
      </Card>

      {/* Backup */}
      <SectionLabel style={{ marginTop: 14 }}>{isUk ? "РЕЗЕРВНА КОПІЯ" : "РЕЗЕРВНАЯ КОПИЯ"}</SectionLabel>
      <Card>
        <div style={{ fontSize:13, fontWeight:700, color:P.text, marginBottom:6 }}>
          💾 {isUk ? "Експорт усіх даних" : "Экспорт всех данных"}
        </div>
        <div style={{ fontSize:11, color:P.textMid, marginBottom:12, lineHeight:1.5 }}>
          {isUk
            ? "Зберігає всі показники, ліки та медкарту в JSON файл. Файл завантажується в папку Завантаження."
            : "Сохраняет все показатели, лекарства и медкарту в JSON файл. Файл скачивается в папку Загрузки."}
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <Btn onClick={() => {
            const backup = {
              version: "1.0",
              date: new Date().toISOString(),
              profile: {
                name: currentProfile.name,
                birthDate: currentProfile.birthDate,
                bloodGroup: currentProfile.bloodGroup,
                heightCm: currentProfile.heightCm,
              },
              norms,
              medMeta,
              vitals: myVitals,
              medications: myMeds,
              medLogs: medLogs.filter(l => l.profileId === currentProfile.id),
              medRecords: myRecords,
            };
            const blob = new Blob([JSON.stringify(backup, null, 2)], { type:"application/json" });
            const url  = URL.createObjectURL(blob);
            const a    = document.createElement("a");
            a.href     = url;
            a.download = `HealthMonitor_${currentProfile.name}_${localDateStr()}.json`;
            a.click();
            URL.revokeObjectURL(url);
          }} style={{ flex:1, padding:"11px", fontSize:13 }}>
            💾 {isUk ? "Завантажити" : "Скачать"}
          </Btn>

          <label style={{
            flex: 1, background: P.sandLight, color: P.text, border: `1.5px solid ${P.sand}`,
            borderRadius: 14, padding: "11px 12px", fontSize: 13, fontWeight: 700,
            cursor: importing ? "wait" : "pointer", fontFamily: "inherit",
            minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center",
            textAlign: "center", boxSizing: "border-box", opacity: importing ? 0.6 : 1,
          }}>
            {importing ? "⏳ ..." : `📥 ${isUk ? "Відновити" : "Восстановить"}`}
            <input
              type="file"
              accept=".json,application/json"
              disabled={importing}
              style={{ display: "none" }}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setImporting(true);
                setImportMsg(null);
                try {
                  const text = await file.text();
                  const parsed = JSON.parse(text);
                  const stats = await importProfileBackup(parsed);
                  setImportMsg({
                    ok: true,
                    text: isUk
                      ? `✅ Відновлено: ${stats.vitalsAdded} показників, ${stats.medsAdded} ліків, ${stats.recordsAdded} записів`
                      : `✅ Восстановлено: ${stats.vitalsAdded} показателей, ${stats.medsAdded} лекарств, ${stats.recordsAdded} записей`,
                  });
                } catch (err) {
                  setImportMsg({
                    ok: false,
                    text: (isUk ? "❌ Помилка імпорту: " : "❌ Ошибка импорта: ") + (err.message || "JSON"),
                  });
                } finally {
                  setImporting(false);
                }
              }}
            />
          </label>
        </div>
        {importMsg && (
          <div style={{
            marginTop: 10, padding: "8px 12px", borderRadius: 10, fontSize: 12, fontWeight: 600,
            background: importMsg.ok ? P.greenLight : P.dangerLight,
            color: importMsg.ok ? P.green : P.danger,
          }}>
            {importMsg.text}
          </div>
        )}
        <div style={{ fontSize:10, color:P.textLight, marginTop:8, textAlign:"center" }}>
          {isUk
            ? "iPhone: Файли → Завантаження · Windows: папка Завантаження"
            : "iPhone: Файлы → Загрузки · Windows: папка Загрузки"}
        </div>
      </Card>

      {/* Account & Logout */}
      <SectionLabel style={{ marginTop: 14 }}>{isUk ? "АКАУНТ" : "АККАУНТ"}</SectionLabel>
      <Card style={{ padding: "14px 16px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
          <div>
            <div style={{ fontSize: 11, color: P.textLight }}>Email</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: P.text }}>{session?.user?.email || "—"}</div>
          </div>
          <Badge label={isUk ? "Захищено RLS" : "Защищено RLS"} color={P.green} bg={P.greenLight} />
        </div>
        <Btn
          onClick={signOut}
          color={P.dangerLight}
          textColor={P.danger}
          style={{ width: "100%", padding: "10px" }}
        >
          🚪 {isUk ? "Вийти з акаунту" : "Выйти из аккаунта"}
        </Btn>
      </Card>

      {/* Apple Health Modal */}
      <Modal open={showAppleHealth} onClose={() => setShowAppleHealth(false)} title={isUk ? "Apple Health Інтеграція" : "Интеграция Apple Health"}>
        <div style={{ fontSize: 13, color: P.textMid, marginBottom: 12 }}>
          {isUk 
            ? "Скопіюйте ці дані для створення автоматизації в додатку «Команди» (Shortcuts) на вашому iPhone." 
            : "Скопируйте эти данные для создания автоматизации в приложении «Команды» (Shortcuts) на вашем iPhone."}
        </div>
        <div style={{ background: P.bg, padding: 12, borderRadius: 8, border: `1px solid ${P.border}`, marginBottom: 12, wordBreak: "break-all", userSelect: "all" }}>
          <b>URL:</b> <br/>
          {import.meta.env.VITE_SUPABASE_URL}/rest/v1/vitals
        </div>
        <div style={{ background: P.bg, padding: 12, borderRadius: 8, border: `1px solid ${P.border}`, marginBottom: 12, wordBreak: "break-all", userSelect: "all" }}>
          <b>Headers:</b><br/>
          apikey: {import.meta.env.VITE_SUPABASE_ANON_KEY}<br/>
          Authorization: Bearer {import.meta.env.VITE_SUPABASE_ANON_KEY}<br/>
          Content-Type: application/json<br/>
          Prefer: return=minimal
        </div>
        <div style={{ background: P.bg, padding: 12, borderRadius: 8, border: `1px solid ${P.border}`, marginBottom: 12, userSelect: "all", whiteSpace: "pre-wrap", fontFamily: "monospace", fontSize: 11 }}>
          <b>JSON Body ({isUk ? "приклад для кроків" : "пример для шагов"}):</b><br/>
          {`{
  "profile_id": "${currentProfile?.id}",
  "type": "steps",
  "value": ВСТАВТЕ_СУМУ_ШАГІВ,
  "date": "ПОТОЧНА_ДАТА"
}`}
        </div>
        <Btn onClick={() => setShowAppleHealth(false)} style={{ width: "100%" }}>{isUk ? "Закрити" : "Закрыть"}</Btn>
      </Modal>

      {/* AI Doctor Summary Modal */}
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

    </div>
  );
}