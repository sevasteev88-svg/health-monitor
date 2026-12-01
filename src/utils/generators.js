import { LANGS } from '../constants/index.js';
import {
  fmtDate,
  fmtTime,
  localDateStr,
  evalBP,
  evalPulse,
  evalSleep,
  evalGlucose,
  evalTemp,
  evalSpo2,
  evalSteps,
  evalMood,
  evalResp,
  evalVo2,
  evalRestPulse,
  stabilityStatus,
  evalAsym,
  evalStepLen,
} from './index.js';

const escHtml = (str) =>
  String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

export async function generateExcel({ profile, vitals, medications, medLogs, medRecords, norms, days, lang }) {
  const XLSX = await import('xlsx');
  const isUk = lang === "uk";

  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - (days === 0 ? 36500 : days));
  const cutoffStr = localDateStr(cutoff);

  const pVitals   = vitals.filter(v => v.profileId === profile.id && v.date >= cutoffStr).sort((a,b) => a.date.localeCompare(b.date));
  const pMeds     = medications.filter(m => m.profileId === profile.id);
  const pRecords  = medRecords.filter(r => r.profileId === profile.id && r.date >= cutoffStr).sort((a,b) => a.date.localeCompare(b.date));

  const wb = XLSX.utils.book_new();

  // ── Sheet 1: Профіль ────────────────────────────────────────────────────────
  const profileData = [
    [isUk ? "Health Monitor — Медичний звіт" : "Health Monitor — Медицинский отчёт"],
    [],
    [isUk ? "Профіль"        : "Профиль",       profile.name],
    [isUk ? "Дата народження": "Дата рождения",  profile.birthDate ? fmtDate(profile.birthDate) : "—"],
    [isUk ? "Група крові"    : "Группа крови",   profile.bloodGroup || "—"],
    [isUk ? "Дата звіту"     : "Дата отчёта",    new Date().toLocaleDateString("uk-UA")],
    [isUk ? "Період"         : "Период",         days === 0 ? (isUk ? "Всі дані" : "Все данные") : `${days} ${isUk?"днів":"дней"}`],
    [],
    [isUk ? "Норми показників" : "Нормы показателей"],
    [isUk ? "Тиск (норма)"     : "Давление (норма)",  `< ${norms.sysWarn}/${norms.diaWarn} мм.рт.ст`],
    [isUk ? "Тиск (увага)"     : "Давление (внимание)",`${norms.sysWarn}–${norms.sysDanger}/${norms.diaWarn}–${norms.diaDanger} мм.рт.ст`],
    [isUk ? "Пульс (норма)"    : "Пульс (норма)",     `${norms.pulseMin}–${norms.pulseMax} уд/хв`],
    [isUk ? "Норма води"       : "Норма воды",        `≥ ${norms.waterGoal} л/день`],
    [isUk ? "Норма сну"        : "Норма сна",         `≥ ${norms.sleepGoal} год`],
  ];
  const wsProfile = XLSX.utils.aoa_to_sheet(profileData);
  wsProfile["!cols"] = [{ wch: 22 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsProfile, isUk ? "Профіль" : "Профиль");

  // ── Sheet 2: Показники ──────────────────────────────────────────────────────
  const vitalsHeader = [
    isUk ? "Дата"      : "Дата",
    isUk ? "Час"       : "Время",
    isUk ? "Тип"       : "Тип",
    isUk ? "Систола"   : "Систола",
    isUk ? "Діастола"  : "Диастола",
    isUk ? "Пульс"     : "Пульс",
    isUk ? "Значення"  : "Значение",
    isUk ? "Одиниця"   : "Единица",
    isUk ? "Глибокий сон" : "Глубокий сон",
    "Core (год)", "REM (год)",
    isUk ? "Прокидання (год)" : "Пробуждения (ч)",
    isUk ? "Статус"    : "Статус",
  ];
  const vitalsRows = pVitals.map(v => {
    let type = "", sys = "", dia = "", pulse = "", value = "", unit = "", status = "";
    if (v.type === "bp") {
      type   = isUk ? "Тиск" : "Давление";
      sys    = v.sys;   dia = v.dia;
      pulse  = v.pulse || "";
      unit   = "мм.рт.ст";
      const s = evalBP(v.sys, v.dia, norms);
      status = s === "ok" ? (isUk?"Норма":"Норма") : s === "warn" ? (isUk?"Увага":"Внимание") : (isUk?"Перевищення":"Превышение");
    } else if (v.type === "pulse") {
      type   = isUk ? "Пульс" : "Пульс";
      value  = v.value; unit = "уд/хв";
      const s = evalPulse(v.value, norms);
      status = s === "ok" ? (isUk?"Норма":"Норма") : s === "warn" ? (isUk?"Увага":"Внимание") : (isUk?"Перевищення":"Превышение");
    } else if (v.type === "water") {
      type   = isUk ? "Вода" : "Вода";
      value  = v.value; unit = "л";
      status = isUk ? "Норма" : "Норма";
    } else if (v.type === "sleep") {
      type   = isUk ? "Сон" : "Сон";
      value  = v.value; unit = "год";
      const s = evalSleep(v.value, norms);
      status = s === "ok" ? (isUk?"Норма":"Норма") : s === "warn" ? (isUk?"Мало":"Мало") : (isUk?"Мало":"Мало");
    } else if (v.type === "glucose") {
      const ctxLabel = v.glucoseCtx === "postmeal" ? (isUk?"після їди":"после еды") : (isUk?"натще":"натощак");
      type   = `${isUk?"Цукор":"Сахар"} (${ctxLabel})`;
      value  = v.value; unit = "ммоль/л";
      const s = evalGlucose(v.value, v.glucoseCtx, norms);
      status = s === "ok" ? (isUk?"Норма":"Норма") : s === "warn" ? (isUk?"Підвищений":"Повышен") : (isUk?"Високий":"Высокий");
    } else if (v.type === "weight") {
      type   = isUk ? "Вага" : "Вес";
      value  = v.value; unit = "кг";
    } else if (v.type === "temp") {
      type   = isUk ? "Температура" : "Температура";
      value  = v.value; unit = "°C";
      const s = evalTemp(v.value, norms);
      status = s === "ok" ? (isUk?"Норма":"Норма") : s === "warn" ? (isUk?"Субфебрилітет":"Субфебрилитет") : (isUk?"Гарячка":"Лихорадка");
    } else if (v.type === "spo2") {
      type   = "SpO₂"; value = v.value; unit = "%";
      const s = evalSpo2(v.value, norms);
      status = s === "ok" ? (isUk?"Норма":"Норма") : s === "warn" ? (isUk?"Знижений":"Снижен") : (isUk?"Низький":"Низкий");
    } else if (v.type === "hrv") {
      type   = "ВСР"; value = v.value; unit = "мс";
    } else if (v.type === "steps") {
      type   = isUk ? "Кроки" : "Шаги"; value = v.value; unit = isUk?"крок.":"шаг.";
    } else if (v.type === "mood") {
      type   = isUk ? "Самопочуття" : "Самочувствие"; value = v.value; unit = "/10";
    } else if (v.type === "resp") {
      type   = isUk ? "Дихання уві сні" : "Дыхание во сне"; value = v.value; unit = isUk?"вд/хв":"вд/мин";
    } else if (v.type === "vo2") {
      type   = isUk ? "Кардіовитривалість" : "Кардиовыносливость"; value = v.value; unit = "мл/кг/хв";
    } else if (v.type === "restpulse") {
      type   = isUk ? "Пульс спокою" : "Пульс покоя"; value = v.value; unit = isUk?"уд/хв":"уд/мин";
    } else if (v.type === "stability") {
      type   = isUk ? "Стійкість ходьби" : "Устойчивость ходьбы";
      value  = v.stabValue==="ok"?(isUk?"Нормальна":"Нормальная"):v.stabValue==="low"?(isUk?"Низька":"Низкая"):(isUk?"Дуже низька":"Очень низкая");
      unit   = "";
    } else if (v.type === "asym") {
      type   = isUk ? "Асиметрія ходи" : "Асимметрия ходьбы"; value = v.value; unit = "%";
    } else if (v.type === "steplen") {
      type   = isUk ? "Довжина кроку" : "Длина шага"; value = v.value; unit = "см";
    }
    return [fmtDate(v.date), fmtTime(v.date), type, sys, dia, pulse, value, unit,
      v.type==="sleep"?(v.sleepDeep||""):"",
      v.type==="sleep"?(v.sleepCore||""):"",
      v.type==="sleep"?(v.sleepRem||""):"",
      v.type==="sleep"?(v.sleepAwake||""):"",
      status];
  });
  const wsVitals = XLSX.utils.aoa_to_sheet([vitalsHeader, ...vitalsRows]);
  wsVitals["!cols"] = [{ wch:12},{wch:7},{wch:12},{wch:9},{wch:9},{wch:7},{wch:10},{wch:10},{wch:14}];
  XLSX.utils.book_append_sheet(wb, wsVitals, isUk ? "Показники" : "Показатели");

  // ── Sheet 3: Ліки ───────────────────────────────────────────────────────────
  const medsHeader = [
    isUk ? "Назва"      : "Название",
    isUk ? "Доза"       : "Доза",
    isUk ? "Одиниця"    : "Единица",
    isUk ? "Час прийому": "Время приёма",
    isUk ? "Дні"        : "Дни",
    isUk ? "Статус"     : "Статус",
    isUk ? "Нотатки"    : "Примечания",
  ];
  const DAYS_SHORT = isUk ? ["Нд","Пн","Вт","Ср","Чт","Пт","Сб"] : ["Вс","Пн","Вт","Ср","Чт","Пт","Сб"];
  const medsRows = pMeds.map(m => [
    m.name, m.dose, m.unit,
    m.times.join(", "),
    m.days && m.days.length > 0 ? m.days.map(d => DAYS_SHORT[d]).join(", ") : (isUk?"Щодня":"Каждый день"),
    m.active ? (isUk?"Активний":"Активный") : (isUk?"Пауза":"Пауза"),
    m.notes || "",
  ]);
  const wsMeds = XLSX.utils.aoa_to_sheet([medsHeader, ...medsRows]);
  wsMeds["!cols"] = [{wch:20},{wch:8},{wch:8},{wch:16},{wch:20},{wch:12},{wch:24}];
  XLSX.utils.book_append_sheet(wb, wsMeds, isUk ? "Ліки" : "Лекарства");

  // ── Sheet 4: Аналізи ────────────────────────────────────────────────────────
  const labHeader = [
    isUk ? "Дата"       : "Дата",
    isUk ? "Категорія"  : "Категория",
    isUk ? "Показник"   : "Показатель",
    isUk ? "Значення"   : "Значение",
    isUk ? "Референс"   : "Референс",
    isUk ? "Одиниця"    : "Единица",
    isUk ? "Статус"     : "Статус",
  ];
  const labRows = [];
  pRecords.filter(r => r.type === "lab").forEach(rec => {
    if (!rec.rows || rec.rows.length === 0) {
      labRows.push([fmtDate(rec.date), rec.category, "—", "—", "—", "—", "—"]);
    } else {
      rec.rows.forEach((row, i) => {
        const statusLabel = row.status === "ok"
          ? (isUk?"Норма":"Норма")
          : row.status === "warn"
          ? (isUk?"Увага":"Внимание")
          : (isUk?"Перевищення":"Превышение");
        labRows.push([
          i === 0 ? fmtDate(rec.date) : "",
          i === 0 ? rec.category : "",
          row.name || "—", row.current || "—", row.ref || "—", row.unit || "—", statusLabel,
        ]);
      });
    }
  });
  const wsLab = XLSX.utils.aoa_to_sheet([labHeader, ...labRows]);
  wsLab["!cols"] = [{wch:12},{wch:16},{wch:22},{wch:12},{wch:14},{wch:10},{wch:14}];
  XLSX.utils.book_append_sheet(wb, wsLab, isUk ? "Аналізи" : "Анализы");

  // ── Sheet 5: Заключення ─────────────────────────────────────────────────────
  const docHeader = [
    isUk ? "Дата"          : "Дата",
    isUk ? "Спеціальність" : "Специальность",
    isUk ? "Лікар"         : "Врач",
    isUk ? "Заключення"    : "Заключение",
    isUk ? "Файлів"        : "Файлов",
  ];
  const docRows = pRecords
    .filter(r => r.type === "doc")
    .map(r => [fmtDate(r.date), r.specialty, r.doctor || "—", r.text || "—", r.files?.length || 0]);
  const wsDoc = XLSX.utils.aoa_to_sheet([docHeader, ...docRows]);
  wsDoc["!cols"] = [{wch:12},{wch:16},{wch:20},{wch:60},{wch:8}];
  XLSX.utils.book_append_sheet(wb, wsDoc, isUk ? "Заключення" : "Заключения");

  // ── Sheet 6: Знімки ─────────────────────────────────────────────────────────
  const imgHeader = [
    isUk ? "Дата"          : "Дата",
    isUk ? "Тип"           : "Тип",
    isUk ? "Ділянка"       : "Область",
    isUk ? "Опис"          : "Описание",
    isUk ? "Знімків"       : "Снимков",
  ];
  const imgRows = pRecords
    .filter(r => r.type === "img")
    .map(r => [fmtDate(r.date), r.imgType, r.bodyPart, r.description || "—", r.images?.length || 0]);
  const wsImg = XLSX.utils.aoa_to_sheet([imgHeader, ...imgRows]);
  wsImg["!cols"] = [{wch:12},{wch:8},{wch:20},{wch:60},{wch:8}];
  XLSX.utils.book_append_sheet(wb, wsImg, isUk ? "Знімки" : "Снимки");

  // ── Download ────────────────────────────────────────────────────────────────
  const fileName = `HealthMonitor_${profile.name.replace(/\s+/g,"_")}_${localDateStr()}.xlsx`;
  XLSX.writeFile(wb, fileName);
}

// ─── PDF GENERATOR ────────────────────────────────────────────────────────────
export function generatePDF({ profile, vitals, medications, medLogs, medRecords, norms, days, lang }) {
  const isUk = lang === "uk";
  const now  = new Date();

  // Filter data by period
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - (days === 0 ? 36500 : days));
  const cutoffStr = localDateStr(cutoff);

  const pVitals = vitals
    .filter(v => v.profileId === profile.id && v.date >= cutoffStr)
    .sort((a, b) => b.date.localeCompare(a.date));

  const pMeds = medications.filter(m => m.profileId === profile.id);

  const pRec = medRecords
    .filter(r => r.profileId === profile.id && r.date >= cutoffStr)
    .sort((a, b) => b.date.localeCompare(a.date));

  const labRec = pRec.filter(r => r.type === "lab");
  const docRec = pRec.filter(r => r.type === "doc");
  const imgRec = pRec.filter(r => r.type === "img");

  // Helper: group vitals by date
  const byDate = {};
  pVitals.forEach(v => {
    const d = v.date.slice(0, 10);
    if (!byDate[d]) byDate[d] = [];
    byDate[d].push(v);
  });

  const periodLabel = days === 0
    ? (isUk ? "Всі дані" : "Все данные")
    : days === 7
    ? (isUk ? "7 днів" : "7 дней")
    : days === 30
    ? (isUk ? "30 днів" : "30 дней")
    : (isUk ? "3 місяці" : "3 месяца");

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>Health Monitor — ${escHtml(profile.name)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #2C2825; background: #fff; font-size: 12px; }
    .page { max-width: 800px; margin: 0 auto; padding: 32px 40px; }

    /* Header */
    .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 2px solid #7BAE8A; }
    .header-title { font-size: 22px; font-weight: 800; color: #2C2825; }
    .header-sub { font-size: 12px; color: #7A6E68; margin-top: 4px; }
    .header-right { text-align: right; font-size: 11px; color: #7A6E68; }
    .profile-pill { display: inline-block; background: #EAF3EC; color: #7BAE8A; border-radius: 8px; padding: 4px 12px; font-weight: 700; font-size: 13px; margin-top: 4px; }

    /* Sections */
    .section { margin-bottom: 24px; }
    .section-title { font-size: 15px; font-weight: 700; color: #2C2825; margin-bottom: 10px; padding: 6px 10px; background: #F7F3EE; border-left: 4px solid #7BAE8A; border-radius: 0 6px 6px 0; }
    .section-title.rose  { border-left-color: #E8A5A0; }
    .section-title.sand  { border-left-color: #D4B896; }
    .section-title.blue  { border-left-color: #A8C5DA; }

    /* Table */
    table { width: 100%; border-collapse: collapse; margin-bottom: 10px; }
    th { background: #F7F3EE; font-size: 10px; font-weight: 700; color: #7A6E68; padding: 6px 8px; text-align: left; border-bottom: 1px solid #EDE8E3; }
    td { padding: 6px 8px; border-bottom: 1px solid #EDE8E3; font-size: 11px; vertical-align: top; }
    tr:last-child td { border-bottom: none; }
    .ok   { color: #7BAE8A; font-weight: 700; }
    .warn { color: #C9A020; font-weight: 700; }
    .bad  { color: #E07070; font-weight: 700; }

    /* Cards */
    .card { border: 1px solid #EDE8E3; border-radius: 10px; padding: 12px 14px; margin-bottom: 10px; }
    .card-title { font-weight: 700; font-size: 13px; margin-bottom: 4px; }
    .card-meta  { font-size: 10px; color: #7A6E68; margin-bottom: 6px; }
    .card-body  { font-size: 11px; line-height: 1.6; color: #2C2825; white-space: pre-wrap; }
    .tag { display: inline-block; background: #EAF3EC; color: #7BAE8A; border-radius: 6px; padding: 2px 8px; font-size: 10px; font-weight: 700; margin-right: 4px; }
    .tag.sand { background: #FAF3EB; color: #D4B896; }

    /* Vitals summary */
    .vitals-grid { display: grid; grid-template-columns: 1fr 1fr 1fr 1fr; gap: 8px; margin-bottom: 12px; }
    .vital-box { border: 1px solid #EDE8E3; border-radius: 8px; padding: 8px 10px; text-align: center; }
    .vital-val { font-size: 16px; font-weight: 800; color: #2C2825; }
    .vital-lbl { font-size: 9px; color: #B0A49E; margin-top: 2px; }

    /* Meds */
    .med-row { display: flex; align-items: center; padding: 6px 0; border-bottom: 1px solid #EDE8E3; gap: 10px; }
    .med-dot  { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }

    /* Footer */
    .footer { margin-top: 32px; padding-top: 12px; border-top: 1px solid #EDE8E3; display: flex; justify-content: space-between; font-size: 10px; color: #B0A49E; }

    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .page { padding: 20px 24px; }
      .no-break { page-break-inside: avoid; }
    }
  </style>
</head>
<body>
<div class="page">

  <!-- Header -->
  <div class="header">
    <div>
      <div class="header-title">❤️ Health Monitor</div>
      <div class="header-sub">${isUk ? "Медичний звіт" : "Медицинский отчёт"} · ${periodLabel}</div>
      <div class="profile-pill">${escHtml(profile.name)}${profile.bloodGroup ? " · " + escHtml(profile.bloodGroup) : ""}${profile.birthDate ? " · " + fmtDate(profile.birthDate) : ""}</div>
    </div>
    <div class="header-right">
      <div>${isUk ? "Сформовано" : "Сформировано"}</div>
      <div style="font-weight:700">${now.toLocaleDateString("uk-UA", { day:"2-digit", month:"2-digit", year:"numeric" })}</div>
      <div>${now.toLocaleTimeString("uk-UA", { hour:"2-digit", minute:"2-digit" })}</div>
    </div>
  </div>

  <!-- VITALS SECTION -->
  ${pVitals.length > 0 ? `
  <div class="section no-break">
    <div class="section-title">${isUk ? "Показники здоров'я" : "Показатели здоровья"}</div>

    <!-- Summary stats -->
    ${(() => {
      const bpEntries = pVitals.filter(v => v.type === "bp");
      const pulseEntries = pVitals.filter(v => v.type === "pulse" || (v.type === "bp" && v.pulse));
      const waterDays = Object.values(
        pVitals.filter(v => v.type === "water").reduce((acc, v) => {
          const d = v.date.slice(0, 10);
          acc[d] = (acc[d] || 0) + v.value;
          return acc;
        }, {})
      );
      const sleepEntries = pVitals.filter(v => v.type === "sleep");

      const avgBP = bpEntries.length
        ? `${Math.round(bpEntries.reduce((s,v)=>s+v.sys,0)/bpEntries.length)}/${Math.round(bpEntries.reduce((s,v)=>s+v.dia,0)/bpEntries.length)}`
        : "—";
      const avgPulse = pulseEntries.length
        ? Math.round(pulseEntries.reduce((s,v)=>s+(v.value||v.pulse),0)/pulseEntries.length)
        : "—";
      const avgWater = waterDays.length
        ? (waterDays.reduce((s,v)=>s+v,0)/waterDays.length).toFixed(1)
        : "—";
      const avgSleep = sleepEntries.length
        ? (sleepEntries.reduce((s,v)=>s+v.value,0)/sleepEntries.length).toFixed(1)
        : "—";

      return `<div class="vitals-grid">
        <div class="vital-box"><div class="vital-val">${avgBP}</div><div class="vital-lbl">${isUk?"Серед. тиск":"Сред. давление"} мм.рт.ст</div></div>
        <div class="vital-box"><div class="vital-val">${avgPulse}</div><div class="vital-lbl">${isUk?"Серед. пульс":"Сред. пульс"} уд/хв</div></div>
        <div class="vital-box"><div class="vital-val">${avgWater}</div><div class="vital-lbl">${isUk?"Серед. вода":"Сред. вода"} л/день</div></div>
        <div class="vital-box"><div class="vital-val">${avgSleep}</div><div class="vital-lbl">${isUk?"Серед. сон":"Сред. сон"} год</div></div>
      </div>`;
    })()}

    <!-- Vitals log table -->
    <table>
      <thead><tr>
        <th>${isUk?"Дата":"Дата"}</th>
        <th>${isUk?"Час":"Время"}</th>
        <th>${isUk?"Тип":"Тип"}</th>
        <th>${isUk?"Значення":"Значение"}</th>
        <th>${isUk?"Статус":"Статус"}</th>
      </tr></thead>
      <tbody>
        ${pVitals.slice(0, 100).map(v => {
          let type = "", value = "", status = "ok";
          if (v.type === "bp") {
            type = isUk ? "Тиск" : "Давление";
            value = `${v.sys}/${v.dia} мм.рт.ст`;
            const s = evalBP(v.sys, v.dia, norms);
            status = s;
          } else if (v.type === "pulse") {
            type = isUk ? "Пульс" : "Пульс";
            value = `${v.value} уд/хв`;
            status = evalPulse(v.value, norms);
          } else if (v.type === "water") {
            type = isUk ? "Вода" : "Вода";
            value = `${v.value} л`;
            status = "ok";
          } else if (v.type === "sleep") {
            type = isUk ? "Сон" : "Сон";
            value = `${v.value} год`;
            status = evalSleep(v.value, norms);
          } else if (v.type === "glucose") {
            const ctx = v.glucoseCtx === "postmeal" ? (isUk?"після їди":"после еды") : (isUk?"натще":"натощак");
            type = `${isUk?"Цукор":"Сахар"} (${ctx})`;
            value = `${v.value} ммоль/л`;
            status = evalGlucose(v.value, v.glucoseCtx, norms);
          } else if (v.type === "weight") {
            type = isUk ? "Вага" : "Вес"; value = `${v.value} кг`; status = "ok";
          } else if (v.type === "temp") {
            type = isUk ? "Температура" : "Температура"; value = `${v.value} °C`;
            status = evalTemp(v.value, norms);
          } else if (v.type === "spo2") {
            type = "SpO₂"; value = `${v.value} %`; status = evalSpo2(v.value, norms);
          } else if (v.type === "hrv") {
            type = "ВСР"; value = `${v.value} мс`; status = "ok";
          } else if (v.type === "steps") {
            type = isUk ? "Кроки" : "Шаги"; value = `${v.value}`; status = evalSteps(v.value, norms);
          } else if (v.type === "mood") {
            type = isUk ? "Самопочуття" : "Самочувствие"; value = `${v.value}/10`; status = evalMood(v.value);
          } else if (v.type === "resp") {
            type = isUk ? "Дихання уві сні" : "Дыхание во сне"; value = `${v.value} ${isUk?"вд/хв":"вд/мин"}`; status = evalResp(v.value, norms);
          } else if (v.type === "vo2") {
            type = isUk ? "Кардіовитривалість" : "Кардиовыносливость"; value = `${v.value} мл/кг/хв`; status = evalVo2(v.value, norms);
          } else if (v.type === "restpulse") {
            type = isUk ? "Пульс спокою" : "Пульс покоя"; value = `${v.value} ${isUk?"уд/хв":"уд/мин"}`; status = evalRestPulse(v.value, norms);
          } else if (v.type === "stability") {
            type = isUk ? "Стійкість ходьби" : "Устойчивость ходьбы";
            value = v.stabValue==="ok"?(isUk?"Нормальна":"Нормальная"):v.stabValue==="low"?(isUk?"Низька":"Низкая"):(isUk?"Дуже низька":"Очень низкая");
            status = stabilityStatus(v.stabValue);
          } else if (v.type === "asym") {
            type = isUk ? "Асиметрія ходи" : "Асимметрия ходьбы"; value = `${v.value}%`; status = evalAsym(v.value, norms);
          } else if (v.type === "steplen") {
            type = isUk ? "Довжина кроку" : "Длина шага"; value = `${v.value} см`; status = evalStepLen(v.value, norms);
          }
          const statusClass = status === "ok" ? "ok" : status === "warn" ? "warn" : "bad";
          const statusLabel = status === "ok" ? (isUk?"Норма":"Норма") : status === "warn" ? (isUk?"Увага":"Внимание") : (isUk?"Перевищення":"Превышение");
          return `<tr>
            <td>${fmtDate(v.date)}</td>
            <td>${fmtTime(v.date)}</td>
            <td>${type}</td>
            <td><strong>${value}</strong></td>
            <td class="${statusClass}">${statusLabel}</td>
          </tr>`;
        }).join("")}
      </tbody>
    </table>
  </div>
  ` : ""}

  <!-- MEDICATIONS SECTION -->
  ${pMeds.length > 0 ? `
  <div class="section no-break">
    <div class="section-title rose">${isUk ? "Лікарські препарати" : "Лекарственные препараты"}</div>
    ${pMeds.map(med => {
      const days2 = med.days && med.days.length > 0
        ? med.days.map(d => ["Нд","Пн","Вт","Ср","Чт","Пт","Сб"][d]).join(", ")
        : (isUk ? "Щодня" : "Каждый день");
      return `<div class="med-row">
        <div class="med-dot" style="background:${escHtml(med.color)}"></div>
        <div style="flex:1">
          <strong>${escHtml(med.name)}</strong> · ${escHtml(med.dose)} ${escHtml(med.unit)}
          ${med.notes ? `<span style="color:#7A6E68"> · ${escHtml(med.notes)}</span>` : ""}
        </div>
        <div style="font-size:10px;color:#7A6E68">${escHtml(med.times.join(", "))} · ${days2}</div>
        <div><span class="tag" style="background:${med.active?"#EAF3EC":"#EDE8E3"};color:${med.active?"#7BAE8A":"#B0A49E"}">${med.active?(isUk?"Активний":"Активный"):(isUk?"Пауза":"Пауза")}</span></div>
      </div>`;
    }).join("")}
  </div>
  ` : ""}

  <!-- LAB RESULTS SECTION -->
  ${labRec.length > 0 ? `
  <div class="section">
    <div class="section-title">${isUk ? "Лабораторні аналізи" : "Лабораторные анализы"}</div>
    ${labRec.map(rec => `
      <div class="card no-break">
        <div class="card-title">🩸 ${escHtml(rec.category)}</div>
        <div class="card-meta">${fmtDate(rec.date)}</div>
        ${rec.rows && rec.rows.length > 0 ? `
        <table>
          <thead><tr>
            <th>${isUk?"Показник":"Показатель"}</th>
            <th>${isUk?"Значення":"Значение"}</th>
            <th>${isUk?"Референс":"Референс"}</th>
            <th>${isUk?"Статус":"Статус"}</th>
          </tr></thead>
          <tbody>
            ${rec.rows.map(row => `<tr>
              <td>${escHtml(row.name || "—")}</td>
              <td><strong>${escHtml(row.current || "—")}</strong> <span style="color:#B0A49E;font-size:9px">${escHtml(row.unit || "")}</span></td>
              <td style="color:#7A6E68">${escHtml(row.ref || "—")}</td>
              <td class="${row.status==="ok"?"ok":row.status==="warn"?"warn":"bad"}">${row.status==="ok"?"✓ "+(isUk?"Норма":"Норма"):row.status==="warn"?"⚠ "+(isUk?"Увага":"Внимание"):"✗ "+(isUk?"Перевищення":"Превышение")}</td>
            </tr>`).join("")}
          </tbody>
        </table>` : `<div style="color:#B0A49E;font-size:11px">${isUk?"Рядки не додано":"Строки не добавлены"}</div>`}
      </div>
    `).join("")}
  </div>
  ` : ""}

  <!-- DOCTOR NOTES SECTION -->
  ${docRec.length > 0 ? `
  <div class="section">
    <div class="section-title sand">${isUk ? "Заключення лікарів" : "Заключения врачей"}</div>
    ${docRec.map(rec => `
      <div class="card no-break">
        <div class="card-title">👨‍⚕️ ${escHtml(rec.specialty)}${rec.doctor ? " — " + escHtml(rec.doctor) : ""}</div>
        <div class="card-meta">${fmtDate(rec.date)}</div>
        <div class="card-body">${escHtml(rec.text || "")}</div>
        ${rec.files && rec.files.length > 0 ? `<div style="margin-top:6px;font-size:10px;color:#7A6E68">📎 ${isUk?"Прикріплено файлів":"Прикреплено файлов"}: ${rec.files.length}</div>` : ""}
      </div>
    `).join("")}
  </div>
  ` : ""}

  <!-- IMAGING SECTION -->
  ${imgRec.length > 0 ? `
  <div class="section">
    <div class="section-title blue">${isUk ? "Інструментальні обстеження" : "Инструментальные обследования"}</div>
    ${imgRec.map(rec => `
      <div class="card no-break">
        <div class="card-title">🔬 ${escHtml(rec.imgType)} · ${escHtml(rec.bodyPart)}</div>
        <div class="card-meta">${fmtDate(rec.date)}</div>
        ${rec.description ? `<div class="card-body">${escHtml(rec.description)}</div>` : ""}
        ${rec.images && rec.images.length > 0 ? `<div style="margin-top:6px;font-size:10px;color:#7A6E68">🖼 ${isUk?"Знімків":"Снимков"}: ${rec.images.length}</div>` : ""}
      </div>
    `).join("")}
  </div>
  ` : ""}

  <!-- Footer -->
  <div class="footer">
    <div>Health Monitor · ${isUk ? "Автоматично згенеровано" : "Автоматически сгенерировано"}</div>
    <div>${escHtml(profile.name)} · ${periodLabel}</div>
  </div>

</div>
<script>window.onload = () => window.print();</script>
</body>
</html>`;

  const win = window.open("", "_blank");
  if (win) {
    win.document.write(html);
    win.document.close();
  }
}

// ─── SETTINGS SCREEN ──────────────────────────────────────────────────────────
