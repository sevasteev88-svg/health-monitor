import React, { useState } from 'react';
import { P, LANGS } from '../constants/index.js';
import { Card, Btn, Badge, Field } from '../components/ui/index.jsx';
import { fmtDate, hashPin } from '../utils/index.js';
import { useApp } from '../contexts/AppContext.jsx';

export function ProfileScreen() {
  const { profiles, setCurrentProfile, addProfile, updateProfile, deleteProfile, signOut, T, loading, loadError, setLoading, loadProfiles } = useApp();
  const isUk = T === LANGS.uk;
  const [showForm, setShowForm]     = useState(false);
  const [editProfileId, setEditProfileId] = useState(null);
  const [pinTarget, setPinTarget]   = useState(null);
  const [pinInput, setPinInput]     = useState("");
  const [pinError, setPinError]     = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const emptyForm = { name:"", birthDate:"", bloodGroup:"", pin:"", pin2:"", heightCm:"", clearPin:false };
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError]   = useState("");
  const [busy, setBusy]             = useState(false);

  const bloodGroups = ["I (0)+","I (0)−","II (A)+","II (A)−","III (B)+","III (B)−","IV (AB)+","IV (AB)−"];
  const avatars     = ["👩","👨","👴","👵","🧑","👦","👧","🧓"];

  // PIN input handler
  const handlePinDigit = (d) => {
    if (pinInput.length >= 4) return;
    const next = pinInput + d;
    setPinInput(next);
    setPinError(false);
    if (next.length === 4) verifyPin(next);
  };

  const verifyPin = async (pin) => {
    setBusy(true);
    const hash = await hashPin(pin);
    if (hash === pinTarget.pinHash) {
      setCurrentProfile(pinTarget.id);
      setPinTarget(null);
      setPinInput("");
    } else {
      setPinError(true);
      setPinInput("");
    }
    setBusy(false);
  };

  const handleSelectProfile = (p) => {
    if (!p.pinHash) {
      setCurrentProfile(p.id);
    } else {
      setPinTarget(p);
    }
  };

  const openEdit = (p) => {
    setEditProfileId(p.id);
    setForm({
      name: p.name || "",
      birthDate: p.birthDate || "",
      bloodGroup: p.bloodGroup || "",
      heightCm: p.heightCm ? String(p.heightCm) : "",
      pin: "",
      pin2: "",
      clearPin: false,
    });
    setFormError("");
    setShowForm(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) return setFormError(isUk ? "Введіть ім'я" : "Введите имя");
    if (form.pin && form.pin.length !== 4) return setFormError(isUk ? "PIN має бути з 4 цифр" : "PIN должен быть из 4 цифр");
    if (form.pin && form.pin !== form.pin2) return setFormError(isUk ? "PIN не збігається" : "PIN не совпадает");
    setBusy(true);
    if (editProfileId) {
      await updateProfile(editProfileId, { ...form, name: form.name.trim(), pin: form.pin || null });
    } else {
      await addProfile({ ...form, name: form.name.trim(), pin: form.pin || null });
    }
    setForm(emptyForm);
    setEditProfileId(null);
    setFormError("");
    setShowForm(false);
    setBusy(false);
  };

  // PIN pad
  const PinPad = () => (
    <div>
      {/* Dots */}
      <div style={{ display:"flex", justifyContent:"center", gap:12, marginBottom:24 }}>
        {[0,1,2,3].map(i => (
          <div key={i} style={{
            width:16, height:16, borderRadius:"50%",
            background: i < pinInput.length ? P.green : P.border,
            transition:"background 0.15s",
          }} />
        ))}
      </div>
      {/* Grid */}
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10, maxWidth:240, margin:"0 auto" }}>
        {[1,2,3,4,5,6,7,8,9,"",0,"⌫"].map((d,i) => (
          <button key={i} onClick={() => {
            if (d === "⌫") { setPinInput(p => p.slice(0,-1)); setPinError(false); }
            else if (d !== "") handlePinDigit(String(d));
          }} style={{
            background: d === "⌫" ? P.roseLight : P.bg,
            color: d === "⌫" ? P.rose : P.text,
            border: `1px solid ${P.border}`, borderRadius:14,
            padding:"16px", fontSize:20, fontWeight:700,
            cursor: d===""?"default":"pointer", fontFamily:"inherit",
            opacity: d===""?0:1,
          }}>{d}</button>
        ))}
      </div>
      {pinError && (
        <div style={{ textAlign:"center", color:P.danger, fontSize:13, fontWeight:600, marginTop:12 }}>
          {isUk?"❌ Невірний PIN":"❌ Неверный PIN"}
        </div>
      )}
    </div>
  );

  if (loading) return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:P.bg }}>
      <div style={{ textAlign:"center" }}>
        <div style={{ fontSize:40, marginBottom:12, animation:"pulse 1.5s ease-in-out infinite" }}>❤️</div>
        <div style={{ fontSize:14, color:P.textMid }}>{T.loadingData}</div>
        <style>{`@keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.5; transform:scale(0.9); } }`}</style>
      </div>
    </div>
  );

  // Connection error screen
  if (loadError) return (
    <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:P.bg, padding:24 }}>
      <div style={{ textAlign:"center", maxWidth:320 }}>
        <div style={{ fontSize:44, marginBottom:14 }}>📡</div>
        <div style={{ fontSize:18, fontWeight:700, color:P.text, marginBottom:8 }}>{T.connError}</div>
        <div style={{ fontSize:13, color:P.textMid, marginBottom:20, lineHeight:1.5 }}>{T.connErrorHint}</div>
        <Btn onClick={()=>{ setLoading(true); loadProfiles(); }} style={{ padding:"12px 28px" }}>
          🔄 {T.retry}
        </Btn>
      </div>
    </div>
  );

  // PIN entry screen
  if (pinTarget) return (
    <div style={{ minHeight:"100vh", background:P.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:340 }}>
        <div style={{ textAlign:"center", marginBottom:32 }}>
          <div style={{ fontSize:40, marginBottom:8 }}>
            {avatars[profiles.findIndex(p=>p.id===pinTarget.id) % avatars.length]}
          </div>
          <div style={{ fontSize:20, fontWeight:700, color:P.text }}>{pinTarget.name}</div>
          <div style={{ fontSize:13, color:P.textMid, marginTop:4 }}>
            {isUk?"Введіть PIN-код":"Введите PIN-код"}
          </div>
        </div>
        <PinPad />
        <div style={{ display:"flex", flexDirection:"column", gap:10, marginTop:24, alignItems:"center" }}>
          <button onClick={()=>{setPinTarget(null);setPinInput("");setPinError(false);}} style={{
            background:"none", border:"none", color:P.textLight, fontSize:13, cursor:"pointer", fontFamily:"inherit",
          }}>← {isUk?"Назад":"Назад"}</button>
        </div>
      </div>
    </div>
  );

  return (
    <div style={{ minHeight:"100vh", background:P.bg, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", padding:24 }}>
      <div style={{ width:"100%", maxWidth:380 }}>
        {/* Logo */}
        <div style={{ textAlign:"center", marginBottom:32 }}>
          <div style={{ fontSize:40, marginBottom:8 }}>❤️</div>
          <div style={{ fontSize:24, fontWeight:800, color:P.text }}>{T.appName}</div>
          <div style={{ fontSize:14, color:P.textMid, marginTop:4 }}>{T.selectProfile}</div>
        </div>

        {/* Profile cards */}
        {profiles.map((p, i) => (
          <Card key={p.id} style={{ display:"flex", alignItems:"center", gap:14, marginBottom:10, cursor:"pointer" }} onClick={() => handleSelectProfile(p)}>
            <div style={{
              width:48, height:48, borderRadius:"50%",
              background: i%2===0 ? P.roseLight : P.greenLight,
              display:"flex", alignItems:"center", justifyContent:"center", fontSize:22,
            }}>{avatars[i % avatars.length]}</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:16, fontWeight:700, color:P.text }}>{p.name}</div>
              {p.birthDate && <div style={{ fontSize:12, color:P.textMid }}>{fmtDate(p.birthDate)}</div>}
              {p.bloodGroup && <Badge label={`🩸 ${p.bloodGroup}`} color={P.rose} bg={P.roseLight} />}
            </div>
            <div style={{ display:"flex", alignItems:"center", gap:6 }} onClick={e => e.stopPropagation()}>
              {p.pinHash && <div style={{ fontSize:11, color:P.textLight }}>🔒 PIN</div>}
              <button onClick={() => openEdit(p)} aria-label={isUk ? "Редагувати" : "Редактировать"} style={{ background:"none", border:"none", fontSize:15, cursor:"pointer", color:P.textMid, padding: 6 }}>✏️</button>
              <button onClick={() => setConfirmDel(p.id)} aria-label={isUk ? "Видалити" : "Удалить"} style={{ background:"none", border:"none", fontSize:16, cursor:"pointer", color:P.textLight, padding: 6 }}>🗑</button>
            </div>
          </Card>
        ))}

        {/* Add / Edit profile */}
        {!showForm ? (
          <button onClick={() => { setEditProfileId(null); setForm(emptyForm); setFormError(""); setShowForm(true); }} style={{
            width:"100%", background:"transparent", border:`1.5px dashed ${P.border}`,
            borderRadius:16, padding:"14px", fontSize:14, color:P.textMid,
            cursor:"pointer", fontWeight:600, fontFamily:"inherit", minHeight:48
          }}>{T.addProfile}</button>
        ) : (
          <Card style={{ marginTop:4 }}>
            <div style={{ fontSize:15, fontWeight:700, color:P.text, marginBottom:12 }}>
              {editProfileId ? (isUk ? "Редагувати профіль" : "Редактировать профиль") : T.createProfile}
            </div>
            <Field label={T.profileName} value={form.name} onChange={v=>setForm(f=>({...f,name:v}))} placeholder={isUk?"Людмила":"Людмила"} />
            <Field label={T.birthDate}   value={form.birthDate} onChange={v=>setForm(f=>({...f,birthDate:v}))} type="date" />
            <Field label={isUk?"Зріст (см)":"Рост (см)"} value={form.heightCm||""} onChange={v=>setForm(f=>({...f,heightCm:v}))} type="number" placeholder="165" min={100} max={220} />
            
            {/* Blood group */}
            <div style={{ marginBottom:12 }}>
              <div style={{ fontSize:12, fontWeight:600, color:P.textMid, marginBottom:6 }}>{T.bloodGroup}</div>
              <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
                {bloodGroups.map(bg => (
                  <button key={bg} onClick={()=>setForm(f=>({...f,bloodGroup:f.bloodGroup===bg?"":bg}))} style={{
                    background: form.bloodGroup===bg ? P.rose : P.bg,
                    color: form.bloodGroup===bg ? "#fff" : P.textMid,
                    border:`1px solid ${form.bloodGroup===bg ? P.rose : P.border}`,
                    borderRadius:8, padding:"6px 10px", fontSize:12, fontWeight:600,
                    cursor:"pointer", fontFamily:"inherit",
                  }}>{bg}</button>
                ))}
              </div>
            </div>

            {/* Optional PIN */}
            <div style={{ background: P.sandLight, padding: 12, borderRadius: 12, marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: P.text, marginBottom: 4 }}>
                🔒 {isUk ? "PIN-код (необов'язково)" : "PIN-код (необязательно)"}
              </div>
              <div style={{ fontSize: 11, color: P.textMid, marginBottom: 8 }}>
                {editProfileId
                  ? (isUk ? "Залиште порожнім, щоб зберегти поточний PIN" : "Оставьте пустым, чтобы сохранить текущий PIN")
                  : (isUk ? "Залиште порожнім, щоб мама входила без коду" : "Оставьте пустым, чтобы мама входила без кода")}
              </div>
              {editProfileId && profiles.find(x => x.id === editProfileId)?.pinHash && (
                <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12, color: P.text, marginBottom: 8, cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={Boolean(form.clearPin)}
                    onChange={e => setForm(f => ({ ...f, clearPin: e.target.checked, pin: "", pin2: "" }))}
                  />
                  <span>{isUk ? "Прибрати PIN-код" : "Убрать PIN-код"}</span>
                </label>
              )}
              {!form.clearPin && (
                <>
                  <Field label={editProfileId ? (isUk ? "Новий PIN (4 цифри)" : "Новый PIN (4 цифры)") : (isUk ? "PIN (4 цифри)" : "PIN (4 цифры)")} value={form.pin} onChange={v=>setForm(f=>({...f,pin:v.slice(0,4)}))} type="password" placeholder="••••" />
                  {form.pin.length > 0 && (
                    <Field label={isUk?"Повторіть PIN":"Повторите PIN"} value={form.pin2} onChange={v=>setForm(f=>({...f,pin2:v.slice(0,4)}))} type="password" placeholder="••••" />
                  )}
                </>
              )}
            </div>

            {formError && (
              <div style={{ color:P.danger, fontSize:12, fontWeight:600, marginBottom:10 }}>{formError}</div>
            )}

            <div style={{ display:"flex", gap:8 }}>
              <Btn onClick={()=>{ setShowForm(false); setEditProfileId(null); setForm(emptyForm); }} outline color={P.textMid} style={{flex:1}}>{T.cancel}</Btn>
              <Btn onClick={handleSave} disabled={busy} style={{flex:1}}>{T.save}</Btn>
            </div>
          </Card>
        )}

        {/* Delete confirmation modal */}
        {confirmDel && (
          <div style={{
            position:"fixed", inset:0, background:"rgba(44,40,37,0.5)",
            display:"flex", alignItems:"center", justifyContent:"center", zIndex:200, padding:24,
          }}>
            <Card style={{ width:"100%", maxWidth:320, textAlign:"center", padding:24 }}>
              <div style={{ fontSize:36, marginBottom:8 }}>⚠️</div>
              <div style={{ fontSize:16, fontWeight:700, color:P.text, marginBottom:6 }}>{T.confirmDelete}</div>
              <div style={{ display:"flex", gap:10, marginTop:16 }}>
                <Btn onClick={()=>setConfirmDel(null)} outline color={P.textMid} style={{flex:1}}>{T.no}</Btn>
                <Btn onClick={()=>{deleteProfile(confirmDel);setConfirmDel(null);}} color={P.danger} style={{flex:1}}>{T.yes}</Btn>
              </div>
            </Card>
          </div>
        )}
        {/* Sign out */}
        <div style={{ textAlign:"center", marginTop:18 }}>
          <button onClick={signOut} style={{
            background:"none", border:"none", color:P.textMid, fontSize:13,
            fontWeight:600, cursor:"pointer", fontFamily:"inherit", padding:"8px 12px"
          }}>
            🚪 {isUk ? "Вийти з акаунту" : "Выйти из аккаунта"}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ProfileScreen;
