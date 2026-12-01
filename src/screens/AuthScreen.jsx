import React, { useState } from 'react';
import { sb } from '../services/supabase.js';
import { P } from '../constants/index.js';
import { Card, Btn, Field } from '../components/ui/index.jsx';
import { useApp } from '../contexts/AppContext.jsx';

export function AuthScreen() {
  const { lang, setLang } = useApp();
  const isUk = lang === "uk";

  const [mode, setMode] = useState("signin"); // "signin" | "signup" | "reset"
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [infoMsg, setInfoMsg] = useState("");

  const handleSubmit = async (e) => {
    e?.preventDefault();
    setErrorMsg("");
    setInfoMsg("");

    if (mode === "reset") {
      if (!email.trim()) {
        setErrorMsg(isUk ? "Введіть ваш email" : "Введите ваш email");
        return;
      }
      setLoading(true);
      try {
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: window.location.origin,
        });
        if (error) throw error;
        setInfoMsg(
          isUk
            ? "Лист для скидання пароля надіслано на вашу пошту."
            : "Письмо для сброса пароля отправлено на вашу почту."
        );
      } catch (err) {
        setErrorMsg(err.message);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg(isUk ? "Будь ласка, заповніть email та пароль" : "Пожалуйста, заполните email и пароль");
      return;
    }

    if (password.length < 6) {
      setErrorMsg(isUk ? "Пароль повинен містити мінімум 6 символів" : "Пароль должен содержать минимум 6 символов");
      return;
    }

    setLoading(true);
    try {
      if (mode === "signin") {
        const { error } = await sb.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) throw error;
      } else {
        const { data, error } = await sb.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) throw error;

        if (data?.user && !data.session) {
          setInfoMsg(
            isUk
              ? "Реєстрація успішна! Перевірте пошту для підтвердження або увійдіть."
              : "Регистрация успешна! Проверьте почту для подтверждения или войдите."
          );
          setMode("signin");
        }
      }
    } catch (err) {
      console.error("Auth error:", err);
      let msg = err.message;
      if (msg.includes("Invalid login credentials")) {
        msg = isUk ? "Невірний email або пароль" : "Неверный email или пароль";
      } else if (msg.includes("User already registered")) {
        msg = isUk ? "Користувач з таким email вже зареєстрований" : "Пользователь с таким email уже зарегистрирован";
      }
      setErrorMsg(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: P.bg,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: 24,
    }}>
      <div style={{ width: "100%", maxWidth: 360 }}>
        {/* Language switch */}
        <div style={{ display: "flex", justifyContent: "center", gap: 8, marginBottom: 24 }}>
          {["uk", "ru"].map(l => (
            <button
              key={l}
              onClick={() => setLang(l)}
              style={{
                background: lang === l ? P.greenLight : "transparent",
                color: lang === l ? P.green : P.textMid,
                border: `1px solid ${lang === l ? P.green : P.border}`,
                borderRadius: 14,
                padding: "4px 12px",
                fontSize: 11,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit"
              }}
            >
              {l === "uk" ? "UA" : "RU"}
            </button>
          ))}
        </div>

        {/* Logo & Title */}
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 44, marginBottom: 8 }}>🛡️❤️</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: P.text }}>Health Monitor</div>
          <div style={{ fontSize: 13, color: P.textMid, marginTop: 4 }}>
            {isUk ? "Безпечний медичний щоденник" : "Безопасный медицинский дневник"}
          </div>
        </div>

        {/* Card */}
        <Card style={{ padding: "20px 20px 24px" }}>
          {/* Mode Switch tabs */}
          {mode !== "reset" ? (
            <div style={{ display: "flex", background: P.bg, borderRadius: 12, padding: 3, marginBottom: 18 }}>
              <button
                type="button"
                onClick={() => { setMode("signin"); setErrorMsg(""); setInfoMsg(""); }}
                style={{
                  flex: 1,
                  background: mode === "signin" ? P.card : "transparent",
                  color: mode === "signin" ? P.text : P.textMid,
                  border: "none",
                  borderRadius: 9,
                  padding: "8px 0",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: mode === "signin" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                  fontFamily: "inherit"
                }}
              >
                {isUk ? "Вхід" : "Вход"}
              </button>
              <button
                type="button"
                onClick={() => { setMode("signup"); setErrorMsg(""); setInfoMsg(""); }}
                style={{
                  flex: 1,
                  background: mode === "signup" ? P.card : "transparent",
                  color: mode === "signup" ? P.text : P.textMid,
                  border: "none",
                  borderRadius: 9,
                  padding: "8px 0",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: mode === "signup" ? "0 1px 3px rgba(0,0,0,0.08)" : "none",
                  fontFamily: "inherit"
                }}
              >
                {isUk ? "Реєстрація" : "Регистрация"}
              </button>
            </div>
          ) : (
            <div style={{ fontSize: 15, fontWeight: 700, color: P.text, marginBottom: 14 }}>
              🔑 {isUk ? "Відновлення пароля" : "Восстановление пароля"}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <Field
              label="Email"
              type="email"
              placeholder="name@example.com"
              value={email}
              onChange={setEmail}
            />
            {mode !== "reset" && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 11, fontWeight: 600, color: P.textMid, marginBottom: 4 }}>
                  {isUk ? "Пароль" : "Пароль"}
                </div>
                <div style={{ position: "relative" }}>
                  <input
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    placeholder="••••••••"
                    style={{
                      width: "100%", padding: "10px 40px 10px 12px", borderRadius: 12,
                      border: `1.5px solid ${P.border}`, background: P.card,
                      fontSize: 15, color: P.text, outline: "none", boxSizing: "border-box",
                      fontFamily: "inherit",
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(s => !s)}
                    aria-label={isUk ? "Показати пароль" : "Показать пароль"}
                    style={{
                      position: "absolute", right: 8, top: "50%", transform: "translateY(-50%)",
                      background: "none", border: "none", cursor: "pointer", fontSize: 16,
                      padding: 4, color: P.textMid,
                    }}
                  >
                    {showPassword ? "🙈" : "👁️"}
                  </button>
                </div>
                {mode === "signin" && (
                  <div style={{ textAlign: "right", marginTop: 6 }}>
                    <button
                      type="button"
                      onClick={() => { setMode("reset"); setErrorMsg(""); setInfoMsg(""); }}
                      style={{
                        background: "none", border: "none", color: P.green, fontSize: 12,
                        fontWeight: 600, cursor: "pointer", fontFamily: "inherit", padding: 0,
                      }}
                    >
                      {isUk ? "Забули пароль?" : "Забыли пароль?"}
                    </button>
                  </div>
                )}
              </div>
            )}

            {errorMsg && (
              <div style={{ color: P.danger, fontSize: 12, marginBottom: 12, lineHeight: 1.4 }}>
                ⚠️ {errorMsg}
              </div>
            )}
            {infoMsg && (
              <div style={{ color: P.green, fontSize: 12, marginBottom: 12, lineHeight: 1.4 }}>
                ℹ️ {infoMsg}
              </div>
            )}

            <Btn
              type="submit"
              style={{ width: "100%", padding: "12px", marginTop: 6 }}
              disabled={loading}
            >
              {loading
                ? (isUk ? "Зачекайте..." : "Подождите...")
                : mode === "reset"
                ? (isUk ? "Надіслати інструкцію" : "Отправить инструкцию")
                : mode === "signin"
                ? (isUk ? "Увійти" : "Войти")
                : (isUk ? "Створити акаунт" : "Создать аккаунт")}
            </Btn>

            {mode === "reset" && (
              <div style={{ textAlign: "center", marginTop: 12 }}>
                <button
                  type="button"
                  onClick={() => { setMode("signin"); setErrorMsg(""); setInfoMsg(""); }}
                  style={{
                    background: "none", border: "none", color: P.textMid, fontSize: 13,
                    fontWeight: 600, cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  ← {isUk ? "Назад до входу" : "Назад ко входу"}
                </button>
              </div>
            )}
          </form>
        </Card>

        <div style={{ textAlign: "center", fontSize: 11, color: P.textLight, marginTop: 18, lineHeight: 1.5 }}>
          🔒 {isUk
            ? "Ваші медичні дані захищені шифруванням при передачі (TLS) та політиками доступу RLS"
            : "Ваши медицинские данные защищены шифрованием при передаче (TLS) и политиками доступа RLS"}
        </div>
      </div>
    </div>
  );
}
