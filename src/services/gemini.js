import { sb } from './supabase.js';
import { localDateStr, parseLocalDate, evalBP } from '../utils/index.js';

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

const CANDIDATE_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-flash-latest"
];

async function fetchWithTimeout(url, options, timeoutMs = 15000) {
  const controller = new AbortController();
  const id = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(id);
  }
}

async function callGemini(model, payload, timeoutMs = 15000) {
  let token = "";
  try {
    const { data } = await sb.auth.getSession();
    token = data?.session?.access_token || "";
  } catch {}

  try {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const proxyRes = await fetchWithTimeout("/api/gemini", {
      method: "POST",
      headers,
      body: JSON.stringify({ model, payload }),
    }, timeoutMs);

    // If serverless proxy exists (anything other than 404), return its JSON
    if (proxyRes.status !== 404) {
      return await proxyRes.json();
    }
  } catch (err) {
    // Only fall back to direct client key if local dev server has no /api/gemini route
    if (!GEMINI_API_KEY) throw err;
  }

  if (!GEMINI_API_KEY) {
    throw new Error("API ключ Gemini не знайдено");
  }

  const directRes = await fetchWithTimeout(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    timeoutMs
  );
  return await directRes.json();
}

// Offline / Local regex fallback when Gemini is busy or network is slow
function parseLocally(text, medList = []) {
  const result = {};
  const lower = text.toLowerCase();

  // 0. Time: e.g. "в 13:05", "12:30", "в 8:00", "в час дня"
  const timeMatch = lower.match(/(?:в|о)?\s*(\d{1,2})[:.](\d{2})/);
  if (timeMatch) {
    const hh = timeMatch[1].padStart(2, '0');
    const mm = timeMatch[2];
    result.time = `${hh}:${mm}`;
  }

  // 1. Blood pressure: e.g. "120 на 80", "135/85", "давление 140 90"
  const bpMatch = lower.match(/(\d{2,3})\s*(?:на|\/)\s*(\d{2,3})/) ||
                  lower.match(/(?:тиск|давление)\s*(\d{2,3})\s+(\d{2,3})/);
  if (bpMatch) {
    const sys = parseInt(bpMatch[1], 10);
    const dia = parseInt(bpMatch[2], 10);
    if (sys >= 60 && sys <= 250 && dia >= 40 && dia <= 150) {
      result.sys = sys;
      result.dia = dia;
    }
  }

  // 2. Pulse: e.g. "пульс 75", "пульс сімдесят п'ять"
  const pulseMatch = lower.match(/(?:пульс|пульса|пульсом)\s*(\d{2,3})/) || lower.match(/(\d{2,3})\s*(?:ударов|ударів|уд\/мин|уд\/хв)/);
  if (pulseMatch) {
    result.pulse = parseInt(pulseMatch[1], 10);
  }

  // 3. Glucose: e.g. "цукор 5.5", "сахар 6,2"
  const glucoseMatch = lower.match(/(?:цукор|сахар|глюкоз[а-я]*)\s*(\d+(?:[.,]\d+)?)/);
  if (glucoseMatch) {
    result.glucose = parseFloat(glucoseMatch[1].replace(',', '.'));
    result.glucoseCtx = lower.includes("після") || lower.includes("после") ? "postmeal" : "fasting";
  }

  // 4. Temperature: e.g. "температура 36.6"
  const tempMatch = lower.match(/(?:температур[а-я]*)\s*(\d{2}(?:[.,]\d+)?)/);
  if (tempMatch) {
    result.temp = parseFloat(tempMatch[1].replace(',', '.'));
  }

  // 5. Weight: e.g. "вага 65.5", "вес 70"
  const weightMatch = lower.match(/(?:ваг[а-я]*|вес[а-я]*)\s*(\d{2,3}(?:[.,]\d+)?)/);
  if (weightMatch) {
    result.weight = parseFloat(weightMatch[1].replace(',', '.'));
  }

  // 6. Water: e.g. "випила 2 склянки", "вода 1.5"
  const glassMatch = lower.match(/(\d+)\s*(?:склянк|стакан)/);
  if (glassMatch) {
    result.water = parseInt(glassMatch[1], 10) * 0.25;
  } else {
    const waterMatch = lower.match(/(?:вод[а-я]*)\s*(\d+(?:[.,]\d+)?)/);
    if (waterMatch) {
      result.water = parseFloat(waterMatch[1].replace(',', '.'));
    }
  }

  // 7. Symptoms & Complaints:
  if (lower.includes("болит") || lower.includes("болить") || lower.includes("голов") || lower.includes("слабост") || lower.includes("тошнот") || lower.includes("чувствую") || lower.includes("почува")) {
    result.symptom = text;
  }

  // 8. Mood / General feeling
  if (lower.includes("отлично") || lower.includes("чудово")) result.mood = 9;
  else if (lower.includes("хорошо") || lower.includes("добре")) result.mood = 8;
  else if (lower.includes("нормально")) result.mood = 7;
  else if (lower.includes("плохо") || lower.includes("погано")) result.mood = 4;

  // 9. Medications: check if active med name is mentioned
  for (const med of medList) {
    if (lower.includes(med.toLowerCase())) {
      result.medTaken = med;
      break;
    }
  }
  if (!result.medTaken && (lower.includes("таблетк") || lower.includes("ліки") || lower.includes("лекарств"))) {
    result.medTaken = medList[0] || "таблетка";
  }

  return Object.keys(result).length > 0 ? result : null;
}

export async function parseVoiceInput(text, medList = []) {
  const medsHint = medList.length > 0 
    ? `\nВідомі ліки користувача: ${medList.join(", ")}. Якщо користувач каже що прийняв/випив ліки зі списку або просто "таблетку", вкажи це в полі "medTaken".` 
    : "";

  const prompt = `
Ты медицинский ассистент приложения контроля здоровья для пожилого человека (мамы).
Пользователь говорит голосом НА РУССКОМ, УКРАИНСКОМ языке или суржике.
Выдели из сказанного текста показатели здоровья и верни их СТРОГО в формате JSON.
Если какого-то значения в тексте нет, пропусти этот ключ.

Ключи (числовые значения пиши как числа, десятичные дроби через точку):
- time (время замера в формате "ЧЧ:ММ", если пользователь назвал время, например "13:05", "08:00")
- sys (систолическое/верхнее давление, число, например 125)
- dia (диастолическое/нижнее давление, число, например 85)
- pulse (пульс/сердцебиение/ударов в минуту, число, например 75)
- mood (оценка самочувствия числом от 1 до 10: "отлично"=9, "хорошо"=8, "нормально"=7, "так себе"=5, "плохо"=4, "очень плохо"=2)
- symptom (текст жалобы, симптома или описания самочувствия, например "немного болит голова", "слабость", "головокружение")
- water (выпитая вода в литрах, число. Стакан/склянка = 0.25)
- sleep (длительность сна в часах, число)
- weight (вес в кг, число)
- temp (температура, число, например 36.6)
- glucose (сахар/глюкоза, число, например 5.5)
- glucoseCtx (контекст сахара: "fasting" натощак, "postmeal" после еды)
- steps (шаги, число)
- spo2 (кислород/сатурация в %, число)
- medTaken (название принятого лекарства, строка)
${medsHint}

Пример 1: "в 13:05 давление 125 на 85, пульс 75, немного болит голова"
Ответ: {"time": "13:05", "sys": 125, "dia": 85, "pulse": 75, "symptom": "немного болит голова", "mood": 6}

Пример 2: "сахар 5.8 натощак, выпила таблетку от давления, чувствую себя хорошо"
Ответ: {"glucose": 5.8, "glucoseCtx": "fasting", "medTaken": "таблетка", "mood": 8}

Текст для распознавания: "${text}"
ВАЖНО: Верни ТОЛЬКО валидный JSON, без markdown, без \`\`\`json.
`;

  let lastError = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const data = await callGemini(model, {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json"
        },
        safetySettings: [
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
        ]
      });

      if (data.error) {
        lastError = new Error(data.error.message);
        console.warn(`Gemini model ${model} error:`, data.error.message);
        continue;
      }
      
      if (!data.candidates || data.candidates.length === 0) {
        continue;
      }
      
      const rawJson = data.candidates[0].content.parts[0].text;
      return JSON.parse(rawJson);
    } catch (err) {
      lastError = err;
      console.warn(`Gemini fetch with ${model} failed:`, err);
    }
  }

  // If all online models failed, use local parser
  const localParsed = parseLocally(text, medList);
  if (localParsed) {
    return localParsed;
  }

  throw lastError || new Error("Не удалось распознать показатели. Попробуйте снова.");
}

export async function parseVoiceAudio(base64Audio, mimeType, activeMedNames = []) {
  const medsHint = activeMedNames.length > 0 
    ? `Список лекарств пациента: ${activeMedNames.join(", ")}.`
    : "";

  const prompt = `
Ты медицинский ассистент приложения контроля здоровья для пожилого человека (мамы).
Прослушай эту аудиозапись. В ней пожилой человек или её родственник говорит голосом свои показатели здоровья на русском, украинском языке или суржике.

Задачи:
1. Точно расшифруй сказанные слова на языке оригинала в поле "transcript".
2. Извлеки показатели здоровья в объект "data" строго в формате JSON.
Если какого-то показателя в аудио нет, не включай его в "data".

Ключи в "data" (числа пиши как числа, десятичные через точку):
- time: время замера в формате "ЧЧ:ММ" (например, "13:05", если пользователь назвал время)
- sys: верхнее систолическое давление (число, например 125)
- dia: нижнее диастолическое давление (число, например 85)
- pulse: пульс / сердцебиение (число, например 75)
- mood: оценка настроения/самочувствия от 1 до 10 (отлично=9, хорошо=8, нормально=7, так себе=5, плохо=4, очень плохо=2)
- symptom: жалоба, симптом или самочувствие словами (например, "немного болит голова", "слабость")
- glucose: сахар в крови (число, например 5.5)
- glucoseCtx: "fasting" (натощак) или "postmeal" (после еды)
- water: вода в литрах (число, стакан=0.25)
- sleep: длительность сна в часах (число)
- weight: вес в кг (число)
- temp: температура (число, например 36.6)
- steps: шаги (число)
- spo2: сатурация/кислород в % (число)
- medTaken: название принятого лекарства
${medsHint}

Формат ответа СТРОГО JSON:
{
  "transcript": "текст того, что было сказано в аудио",
  "data": {
    "time": "13:05",
    "sys": 125,
    "dia": 85,
    "pulse": 75,
    "symptom": "немного болит голова"
  }
}
ВАЖНО: Верни ТОЛЬКО валидный JSON, без markdown, без \`\`\`json.
`;

  let lastError = null;
  const cleanMimeType = (mimeType || "audio/mp4").split(';')[0];

  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await callGemini(model, {
        contents: [{
          parts: [
            { inlineData: { mimeType: cleanMimeType, data: base64Audio } },
            { text: prompt }
          ]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        },
        safetySettings: [
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
        ]
      }, 20000);

      if (res.error) {
        lastError = new Error(res.error.message);
        console.warn(`Gemini audio model ${model} error:`, res.error.message);
        continue;
      }
      if (!res.candidates || res.candidates.length === 0) continue;
      
      const rawText = res.candidates[0].content.parts[0].text;
      const parsed = JSON.parse(rawText);
      return {
        transcript: parsed.transcript || "",
        data: parsed.data || parsed
      };
    } catch (err) {
      lastError = err;
      console.warn(`Gemini audio fetch with ${model} failed:`, err);
    }
  }

  throw lastError || new Error("Не удалось обработать аудиозапись.");
}

export async function transcribeMedicalAudio(base64Audio, mimeType, kind = "doc", lang = "uk") {
  const cleanMimeType = (mimeType || "audio/mp4").split(';')[0];
  const langLabel = lang === "uk" ? "украинском" : "русском";

  const roleHint =
    kind === "doc"
      ? "как структурированное врачебное заключение и рекомендации (диагноз, назначения)"
      : kind === "img"
      ? "как описание инструментального медицинского обследования (УЗИ, МРТ, КТ, рентген)"
      : "как аккуратную запись в дневнике самочувствия пациента";

  const prompt = `Прослушай эту аудиозапись на ${langLabel} языке (возможен суржик).
Расшифруй сказанное на языке оригинала, исправь оговорки, расставь знаки препинания и оформи текст ${roleHint}.
Верни ТОЛЬКО готовый чистый текст без кавычек, заголовков и markdown.`;

  let lastError = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await callGemini(model, {
        contents: [{
          parts: [
            { inlineData: { mimeType: cleanMimeType, data: base64Audio } },
            { text: prompt }
          ]
        }],
        safetySettings: [
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
        ]
      }, 20000);

      if (res.error) {
        lastError = new Error(res.error.message);
        continue;
      }
      const text = res.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err;
      console.warn(`transcribeMedicalAudio (${model}) failed:`, err);
    }
  }

  throw lastError || new Error("Не вдалося розпізнати аудіозапис.");
}

export async function generateDoctorSummary({ profile, vitals = [], medications = [], medLogs = [], medRecords = [], norms = {}, days = 30, lang = "uk" }) {
  const isUk = lang === "uk";
  const periodDays = days > 0 ? days : 365;
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - periodDays);
  const cutoffStr = localDateStr(cutoff);

  const pv = vitals.filter(v => v.profileId === profile?.id && v.date >= cutoffStr);
  const pr = medRecords.filter(r => r.profileId === profile?.id && r.date >= cutoffStr);
  const pm = medications.filter(m => m.profileId === profile?.id);

  // BP stats
  const bps = pv.filter(v => v.type === "bp" && v.sys && v.dia);
  const bpSummary = bps.length ? {
    count: bps.length,
    avgSys: Math.round(bps.reduce((s, v) => s + v.sys, 0) / bps.length),
    avgDia: Math.round(bps.reduce((s, v) => s + v.dia, 0) / bps.length),
    minSys: Math.min(...bps.map(v => v.sys)),
    maxSys: Math.max(...bps.map(v => v.sys)),
    minDia: Math.min(...bps.map(v => v.dia)),
    maxDia: Math.max(...bps.map(v => v.dia)),
    elevatedCount: bps.filter(v => evalBP(v.sys, v.dia, norms) !== "ok").length,
    dangerCount: bps.filter(v => evalBP(v.sys, v.dia, norms) === "bad").length,
  } : null;

  // Pulse stats
  const pulseVals = pv
    .filter(v => v.type === "pulse" || (v.type === "bp" && v.pulse))
    .map(v => v.type === "pulse" ? v.value : v.pulse)
    .filter(x => x != null && x > 0);
  const pulseSummary = pulseVals.length ? {
    count: pulseVals.length,
    avg: Math.round(pulseVals.reduce((s, x) => s + x, 0) / pulseVals.length),
    min: Math.min(...pulseVals),
    max: Math.max(...pulseVals),
  } : null;

  // Glucose stats
  const glucFast = pv.filter(v => v.type === "glucose" && v.glucoseCtx !== "postmeal" && v.value > 0).map(v => v.value);
  const glucPost = pv.filter(v => v.type === "glucose" && v.glucoseCtx === "postmeal" && v.value > 0).map(v => v.value);
  const avgNum = (arr) => arr.length ? +(arr.reduce((s, x) => s + x, 0) / arr.length).toFixed(1) : null;

  // Weight delta
  const weights = pv.filter(v => v.type === "weight" && v.value > 0).sort((a, b) => a.date.localeCompare(b.date));
  const weightSummary = weights.length ? {
    latest: weights[weights.length - 1].value,
    delta: weights.length >= 2 ? +(weights[weights.length - 1].value - weights[0].value).toFixed(1) : 0,
  } : null;

  // Sleep, steps, temp
  const sleepAvg = avgNum(pv.filter(v => v.type === "sleep" && v.value > 0).map(v => v.value));
  const stepsByDay = {};
  pv.filter(v => v.type === "steps" && v.value > 0).forEach(v => {
    const d = v.date.slice(0, 10);
    stepsByDay[d] = Math.max(stepsByDay[d] || 0, v.value);
  });
  const stepsVals = Object.values(stepsByDay);
  const stepsAvg = stepsVals.length ? Math.round(stepsVals.reduce((s, x) => s + x, 0) / stepsVals.length) : null;
  const temps = pv.filter(v => v.type === "temp" && v.value > 0).map(v => v.value);
  const tempMax = temps.length ? Math.max(...temps) : null;

  // Meds adherence over the window (up to 30 days)
  const checkDays = Math.min(periodDays, 30);
  const activeMeds = pm.filter(m => m.active !== false);
  let medTotal = 0, medTaken = 0;
  for (let i = 0; i < checkDays; i++) {
    const dObj = new Date();
    dObj.setDate(dObj.getDate() - i);
    const dStr = localDateStr(dObj);
    const dow = parseLocalDate(dStr).getDay();
    activeMeds.forEach(med => {
      const mDays = med.days?.length > 0 ? med.days.map(Number) : [0, 1, 2, 3, 4, 5, 6];
      if (!mDays.includes(dow)) return;
      (med.times || []).forEach(t => {
        medTotal++;
        const k = `${med.id}_${dStr}_${t}`;
        if (medLogs.find(l => l.key === k && l.status === "taken")) medTaken++;
      });
    });
  }
  const medAdherencePct = medTotal > 0 ? Math.round((medTaken / medTotal) * 100) : null;

  // Lab abnormalities and symptoms
  const labIssues = [];
  pr.filter(r => r.type === "lab").slice(0, 6).forEach(r => {
    (r.rows || []).forEach(row => {
      if (row.status && row.status !== "ok") {
        labIssues.push(`${r.date} | ${r.category}: ${row.name} = ${row.current} ${row.unit || ""} (реф: ${row.ref || "—"}, статус: ${row.status})`);
      }
    });
  });

  const symptomNotes = pr
    .filter(r => r.type === "symptom" || r.type === "voice_note")
    .slice(0, 10)
    .map(r => `${r.date}: ${(r.description || r.text || "").slice(0, 160)}`);

  const dataBlock = JSON.stringify({
    patient: {
      name: profile?.name,
      birthDate: profile?.birthDate || null,
      bloodGroup: profile?.bloodGroup || null,
      heightCm: profile?.heightCm || norms?.heightCm || null,
    },
    periodDays: days === 0 ? "all" : periodDays,
    vitals: {
      bp: bpSummary,
      pulse: pulseSummary,
      glucoseFastingAvg: avgNum(glucFast),
      glucoseFastingMax: glucFast.length ? Math.max(...glucFast) : null,
      glucosePostmealAvg: avgNum(glucPost),
      glucosePostmealMax: glucPost.length ? Math.max(...glucPost) : null,
      weight: weightSummary,
      sleepAvgHours: sleepAvg,
      stepsAvgPerDay: stepsAvg,
      tempMax,
    },
    medications: activeMeds.map(m => `${m.name} ${m.dose}${m.unit} (${(m.times || []).join(", ")})`),
    medicationAdherencePct: medAdherencePct,
    abnormalLabs: labIssues,
    recentSymptoms: symptomNotes,
  }, null, 2);

  const langInstr = isUk ? "українською мовою" : "на русском языке";
  const disclaimer = isUk
    ? "Інформаційне резюме сформовано автоматично на основі щоденника пацієнта; не є медичним діагнозом."
    : "Информационное резюме сформировано автоматически на основе дневника пациента; не является медицинским диагнозом.";

  const prompt = `Ты опытный врач-терапевт, помогающий подготовить краткую, чёткую выписку для очного визита к кардиологу/терапевту.
На основе приведённых данных дневника пациента составь структурированное резюме ${langInstr} (без markdown-разметки звёздочками **, используй простые эмодзи-заголовки и тире для списков).

Разделы:
1. 📋 Загальна картина / Общая картина (кратко возраст/профиль и общий тренд)
2. ❤️ Серцево-судинні показники / Сердечно-сосудистые показатели (тиск, пульс, частота скачків)
3. 🩸 Метаболізм, сон та активність / Метаболизм, сон и активность (цукор, вага, сон, кроки)
4. 💊 Терапія та прихильність / Терапия и приверженность (список ліків і % виконання)
5. 🔍 Ключові скарги та відхилення в аналізах / Ключевые жалобы и отклонения в анализах
6. ❓ 2–3 практичні питання лікарю на прийом / 2–3 практических вопроса врачу на приём

В конце обязательно добавь строку:
ℹ️ ${disclaimer}

Данные пациента:
${dataBlock}`;

  let lastError = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await callGemini(model, {
        contents: [{ parts: [{ text: prompt }] }],
        safetySettings: [
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
        ]
      }, 25000);

      if (res.error) {
        lastError = new Error(res.error.message);
        continue;
      }
      const text = res.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err;
      console.warn(`generateDoctorSummary (${model}) failed:`, err);
    }
  }

  throw lastError || new Error(isUk ? "Не вдалося сформувати AI-резюме." : "Не удалось сформировать AI-резюме.");
}

export async function parseLabPhoto(base64Image, mimeType = "image/jpeg", lang = "uk") {
  const isUk = lang === "uk";
  const cleanMimeType = (mimeType || "image/jpeg").split(";")[0];

  const prompt = `Ты медицинский OCR-ассистент. Внимательно изучи фотографию лабораторного бланка анализов.
Извлеки все показатели анализов в строгий JSON.

Формат ответа:
{
  "category": "название типа анализа на ${isUk ? "украинском" : "русском"} языке (например: ${isUk ? "Аналіз крові, Біохімія, Гормони, Ліпідограма, Аналіз сечі" : "Анализ крови, Биохимия, Гормоны, Липидограмма, Анализ мочи"})",
  "date": "YYYY-MM-DD если дата видна на бланке, иначе null",
  "rows": [
    {
      "name": "название показателя",
      "current": "значение строкой (десятичная точка)",
      "ref": "референсные значения строкой (например 120–160 или < 5.2)",
      "unit": "единица измерения строкой (например г/л, ммоль/л)",
      "status": "ok | warn | bad"
    }
  ]
}

Правила определения status:
- Если значение в пределах референса -> "ok"
- Если чуть выходит за границу или пограничное -> "warn"
- Если заметно выше/ниже референса или отмечено красным/жирным/H/L -> "bad"

Верни ТОЛЬКО валидный JSON без markdown.`;

  let lastError = null;
  for (const model of CANDIDATE_MODELS) {
    try {
      const res = await callGemini(model, {
        contents: [{
          parts: [
            { inlineData: { mimeType: cleanMimeType, data: base64Image } },
            { text: prompt }
          ]
        }],
        generationConfig: {
          responseMimeType: "application/json"
        },
        safetySettings: [
          { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
          { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" }
        ]
      }, 25000);

      if (res.error) {
        lastError = new Error(res.error.message);
        continue;
      }
      const rawText = res.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const parsed = JSON.parse(rawText);
      const rows = Array.isArray(parsed.rows)
        ? parsed.rows
            .filter(r => r && r.name)
            .map(r => ({
              name: String(r.name || "").trim(),
              current: String(r.current ?? "").trim(),
              ref: String(r.ref ?? "").trim(),
              unit: String(r.unit ?? "").trim(),
              status: ["ok", "warn", "bad"].includes(r.status) ? r.status : "ok",
            }))
        : [];

      return {
        category: String(parsed.category || (isUk ? "Аналіз крові" : "Анализ крови")).trim(),
        date: parsed.date && /^\d{4}-\d{2}-\d{2}$/.test(parsed.date) ? parsed.date : null,
        rows,
      };
    } catch (err) {
      lastError = err;
      console.warn(`parseLabPhoto (${model}) failed:`, err);
    }
  }

  throw lastError || new Error(isUk ? "Не вдалося розпізнати бланк аналізів." : "Не удалось распознать бланк анализов.");
}
