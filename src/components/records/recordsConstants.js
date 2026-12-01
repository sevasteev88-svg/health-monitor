import { sb } from '../../services/supabase.js';

export const LAB_CATEGORIES_UK = ["Аналіз крові","Аналіз сечі","Біохімія","Гормони","Ліпідограма","Коагулограма","Імунологія"];
export const LAB_CATEGORIES_RU = ["Анализ крови","Анализ мочи","Биохимия","Гормоны","Липидограмма","Коагулограмма","Иммунология"];

export const LAB_TEMPLATES = {
  cbc: {
    nameUk: "Загальний аналіз крові", nameRu: "Общий анализ крови",
    category: { uk: "Аналіз крові", ru: "Анализ крови" },
    rows: [
      { uk:"Гемоглобін", ru:"Гемоглобин", ref:"120–160", unit:"г/л" },
      { uk:"Еритроцити", ru:"Эритроциты", ref:"3.9–5.0", unit:"10¹²/л" },
      { uk:"Лейкоцити", ru:"Лейкоциты", ref:"4.0–9.0", unit:"10⁹/л" },
      { uk:"Тромбоцити", ru:"Тромбоциты", ref:"180–320", unit:"10⁹/л" },
      { uk:"ШОЕ", ru:"СОЭ", ref:"2–20", unit:"мм/год" },
      { uk:"Гематокрит", ru:"Гематокрит", ref:"36–46", unit:"%" },
    ],
  },
  urine: {
    nameUk: "Загальний аналіз сечі", nameRu: "Общий анализ мочи",
    category: { uk: "Аналіз сечі", ru: "Анализ мочи" },
    rows: [
      { uk:"Білок", ru:"Белок", ref:"< 0.033", unit:"г/л" },
      { uk:"Глюкоза", ru:"Глюкоза", ref:"відсутня", unit:"" },
      { uk:"Лейкоцити", ru:"Лейкоциты", ref:"0–5", unit:"в п/з" },
      { uk:"Еритроцити", ru:"Эритроциты", ref:"0–2", unit:"в п/з" },
      { uk:"Питома вага", ru:"Удельный вес", ref:"1010–1025", unit:"" },
    ],
  },
  biochem: {
    nameUk: "Біохімія крові", nameRu: "Биохимия крови",
    category: { uk: "Біохімія", ru: "Биохимия" },
    rows: [
      { uk:"Глюкоза", ru:"Глюкоза", ref:"3.9–6.1", unit:"ммоль/л" },
      { uk:"Загальний білок", ru:"Общий белок", ref:"64–83", unit:"г/л" },
      { uk:"Креатинін", ru:"Креатинин", ref:"53–97", unit:"мкмоль/л" },
      { uk:"Сечовина", ru:"Мочевина", ref:"2.5–6.4", unit:"ммоль/л" },
      { uk:"АЛТ", ru:"АЛТ", ref:"< 31", unit:"Од/л" },
      { uk:"АСТ", ru:"АСТ", ref:"< 31", unit:"Од/л" },
      { uk:"Білірубін загальний", ru:"Билирубин общий", ref:"3.4–17.1", unit:"мкмоль/л" },
    ],
  },
  lipid: {
    nameUk: "Ліпідограма", nameRu: "Липидограмма",
    category: { uk: "Ліпідограма", ru: "Липидограмма" },
    rows: [
      { uk:"Загальний холестерин", ru:"Общий холестерин", ref:"< 5.2", unit:"ммоль/л" },
      { uk:"ЛПНЩ (LDL)", ru:"ЛПНП (LDL)", ref:"< 3.0", unit:"ммоль/л" },
      { uk:"ЛПВЩ (HDL)", ru:"ЛПВП (HDL)", ref:"> 1.2", unit:"ммоль/л" },
      { uk:"Тригліцериди", ru:"Триглицериды", ref:"< 1.7", unit:"ммоль/л" },
    ],
  },
  thyroid: {
    nameUk: "Щитоподібна залоза", nameRu: "Щитовидная железа",
    category: { uk: "Гормони", ru: "Гормоны" },
    rows: [
      { uk:"ТТГ", ru:"ТТГ", ref:"0.4–4.0", unit:"мМО/л" },
      { uk:"Т4 вільний", ru:"Т4 свободный", ref:"9.0–22.0", unit:"пмоль/л" },
      { uk:"Т3 вільний", ru:"Т3 свободный", ref:"2.6–5.7", unit:"пмоль/л" },
    ],
  },
  glycated: {
    nameUk: "Глікований гемоглобін", nameRu: "Гликированный гемоглобин",
    category: { uk: "Біохімія", ru: "Биохимия" },
    rows: [
      { uk:"HbA1c", ru:"HbA1c", ref:"< 6.0", unit:"%" },
    ],
  },
};

export const DOC_TYPES_UK = ["Терапевт","Кардіолог","Невролог","Ортопед","Ендокринолог","Офтальмолог","Уролог","Гінеколог","Інший"];
export const DOC_TYPES_RU = ["Терапевт","Кардиолог","Невролог","Ортопед","Эндокринолог","Офтальмолог","Уролог","Гинеколог","Другой"];
export const IMG_TYPES_UK = ["МРТ","КТ","УЗД","Рентген","ЕКГ","ЕЕГ","Ендоскопія","Інше"];
export const IMG_TYPES_RU = ["МРТ","КТ","УЗИ","Рентген","ЭКГ","ЭЭГ","Эндоскопия","Другое"];

export const BUCKET = "health-monitor";

export const getFileUrl = async (path, defaultUrl) => {
  if (!path) return defaultUrl || null;
  try {
    const { data, error } = await sb.storage.from(BUCKET).createSignedUrl(path, 3600);
    if (!error && data?.signedUrl) return data.signedUrl;
  } catch (err) {
    console.error("Signed URL error:", err);
  }
  return defaultUrl || null;
};

export const uploadToStorage = async (file, profileId) => {
  const ext  = file.name.split(".").pop();
  const path = `${profileId}/${Date.now()}_${Math.random().toString(36).slice(2)}.${ext}`;
  const { error } = await sb.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600", upsert: false,
  });
  if (error) {
    console.error("Storage upload error:", error);
    return new Promise((res, rej) => {
      const r = new FileReader();
      r.onload = () => res({ name: file.name, data: r.result, url: null, path: null });
      r.onerror = rej;
      r.readAsDataURL(file);
    });
  }
  const signed = await getFileUrl(path, null);
  const publicRes = sb.storage.from(BUCKET).getPublicUrl(path);
  const finalUrl = signed || publicRes.data?.publicUrl || null;
  return { name: file.name, url: finalUrl, path, data: null };
};

export const deleteFromStorage = async (path) => {
  if (!path) return;
  await sb.storage.from(BUCKET).remove([path]);
};
