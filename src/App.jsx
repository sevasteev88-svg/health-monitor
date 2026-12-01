import React, { lazy, Suspense } from 'react';
import { AppProvider, useApp } from './contexts/AppContext.jsx';
import { P } from './constants/index.js';

const AuthScreen = lazy(() => import('./screens/AuthScreen.jsx').then(m => ({ default: m.AuthScreen })));
const ProfileScreen = lazy(() => import('./screens/ProfileScreen.jsx').then(m => ({ default: m.ProfileScreen })));
const TodayScreen = lazy(() => import('./screens/TodayScreen.jsx').then(m => ({ default: m.TodayScreen })));
const TrendsScreen = lazy(() => import('./screens/TrendsScreen.jsx').then(m => ({ default: m.TrendsScreen })));
const MedsScreen = lazy(() => import('./screens/MedsScreen.jsx').then(m => ({ default: m.MedsScreen })));
const RecordsScreen = lazy(() => import('./screens/RecordsScreen.jsx').then(m => ({ default: m.RecordsScreen })));
const SettingsScreen = lazy(() => import('./screens/SettingsScreen.jsx').then(m => ({ default: m.SettingsScreen })));

const STYLE = `
* { box-sizing:border-box; margin:0; padding:0; }
body { font-family:-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background:${P.bg}; color:${P.text}; -webkit-tap-highlight-color: transparent; }
::-webkit-scrollbar { display:none; }
@keyframes slideUp { from { transform:translateY(100%); } to { transform:translateY(0); } }
@keyframes pulse { 0%,100% { opacity:1; transform:scale(1); } 50% { opacity:0.5; transform:scale(0.9); } }
.easy-mode { zoom: 1.12; }
@supports not (zoom: 1.12) { .easy-mode { font-size: 112%; } }
.easy-mode button { min-height: 44px; }
@media (min-width: 520px) {
  body { background: #EFEAE3; }
  .app-shell { box-shadow: 0 0 28px rgba(44,40,37,0.08); }
}
`;

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 24, textAlign: "center", background: "#FFFFFF", borderRadius: 16, margin: "24px 0" }}>
          <div style={{ fontSize: 36, marginBottom: 10 }}>⚠️</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: "#2C2825", marginBottom: 8 }}>Виникла помилка</div>
          <div style={{ fontSize: 12, color: "#7A6E68", marginBottom: 16 }}>
            {this.state.error?.message || "Помилка завантаження екрану"}
          </div>
          <button onClick={() => { this.setState({ hasError: false }); window.location.reload(); }} style={{
            background: P.green, color: "#fff", border: "none", borderRadius: 12, padding: "10px 20px", fontSize: 14, fontWeight: 700, cursor: "pointer", fontFamily: "inherit"
          }}>
            Оновити сторінку
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function MainApp() {
  const { session, authLoading, currentProfile, setCurrentProfile, T, lang, activeTab, setActiveTab, easyMode, isOnline, pendingSyncCount, syncOfflineQueue } = useApp();
  const isUk = lang === "uk";

  const screenMap = {
    today:    <TodayScreen />,
    trends:   <TrendsScreen />,
    meds:     <MedsScreen />,
    records:  <RecordsScreen />,
    settings: <SettingsScreen />,
  };

  const TABS = [
    { id: "today", icon: "❤️" },
    { id: "trends", icon: "📈" },
    { id: "meds", icon: "💊" },
    { id: "records", icon: "🏥" },
    { id: "settings", icon: "⚙️" },
  ];

  const LoadingFallback = (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"center", minHeight:200, color:P.textMid, fontSize:14 }}>
      <span style={{ fontSize:28, animation:"pulse 1.5s ease-in-out infinite" }}>❤️</span>
    </div>
  );

  if (authLoading) {
    return (
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:P.bg }}>
        <style>{STYLE}</style>
        {LoadingFallback}
      </div>
    );
  }

  if (!session) {
    return (
      <Suspense fallback={LoadingFallback}>
        <style>{STYLE}</style>
        <AuthScreen />
      </Suspense>
    );
  }

  if (!currentProfile) return (
    <Suspense fallback={LoadingFallback}>
      <style>{STYLE}</style>
      <ProfileScreen />
    </Suspense>
  );

  return (
    <div
      className={`app-shell${easyMode ? " easy-mode" : ""}`}
      style={{ maxWidth: easyMode ? 480 : 450, margin:"0 auto", minHeight:"100vh", background:P.bg, display:"flex", flexDirection:"column" }}
    >
      <style>{STYLE}</style>
      {/* Header */}
      <div style={{ padding:"12px 16px", background:P.bg, position:"sticky", top:0, zIndex:100, borderBottom:`1px solid ${P.border}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
          <div style={{ fontSize:18, fontWeight:800, color:P.text }}>{T.appName}</div>
          <button onClick={() => setCurrentProfile(null)} style={{
            background:P.roseLight, border:"none", borderRadius:20,
            padding:"6px 12px", fontSize:13, color:P.rose,
            fontWeight:700, cursor:"pointer", fontFamily:"inherit", minHeight:34
          }}>{currentProfile.name} ▾</button>
        </div>
      </div>
      {/* Offline / Pending Sync Banner */}
      {(!isOnline || pendingSyncCount > 0) && (
        <div
          onClick={() => isOnline && syncOfflineQueue()}
          style={{
            background: !isOnline ? P.warnLight : P.greenLight,
            color: !isOnline ? "#8A6B12" : P.green,
            borderBottom: `1px solid ${P.border}`,
            padding: "8px 14px",
            fontSize: 12,
            fontWeight: 700,
            textAlign: "center",
            cursor: isOnline ? "pointer" : "default",
          }}
        >
          {!isOnline
            ? (isUk
                ? `📡 Офлайн-режим — записи збережуться та синхронізуються автоматично${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ""}`
                : `📡 Офлайн-режим — записи сохранятся и синхронизируются автоматически${pendingSyncCount > 0 ? ` (${pendingSyncCount})` : ""}`)
            : (isUk
                ? `🔄 Синхронізація (${pendingSyncCount})… Натисніть, щоб повторити`
                : `🔄 Синхронизация (${pendingSyncCount})… Нажмите, чтобы повторить`)}
        </div>
      )}
      {/* Content */}
      <div style={{ flex:1, padding:"12px 12px 0", overflowY:"auto", paddingBottom:90 }}>
        <ErrorBoundary>
          <Suspense fallback={LoadingFallback}>
            {screenMap[activeTab]}
          </Suspense>
        </ErrorBoundary>
      </div>
      {/* Bottom nav */}
      <nav aria-label="Main Navigation" style={{ 
        position:"fixed", bottom:0, left:"50%", transform:"translateX(-50%)", 
        width:"100%", maxWidth: easyMode ? 480 : 450, display:"flex", background:P.card, 
        borderTop:`1px solid ${P.border}`, 
        padding:"6px 0 max(12px, env(safe-area-inset-bottom, 12px))", 
        zIndex:100,
        boxShadow:"0 -2px 10px rgba(44,40,37,0.04)"
      }}>
        {TABS.map(t => {
          const labels = { today:T.today, trends:T.trends, meds:T.meds, records:T.records, settings:T.settings };
          const isActive = activeTab === t.id;
          return (
            <button key={t.id} onClick={() => setActiveTab(t.id)} style={{ 
              flex:1, background:"transparent", border:"none", 
              display:"flex", flexDirection:"column", alignItems:"center", 
              justifyContent:"center", gap:3, cursor:"pointer", padding:"4px 2px",
              fontFamily:"inherit", minHeight:48
            }}>
              <div style={{ fontSize:isActive?24:20, transition:"all 0.15s", lineHeight:1 }}>{t.icon}</div>
              <div style={{ 
                fontSize:11, 
                fontWeight:isActive?700:500, 
                color:isActive?P.green:P.textMid,
                letterSpacing: "-0.2px"
              }}>{labels[t.id]}</div>
              {isActive ? (
                <div style={{ width:20, height:3, borderRadius:3, background:P.green, marginTop:1 }} />
              ) : (
                <div style={{ width:20, height:3, marginTop:1 }} />
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <MainApp />
    </AppProvider>
  );
}
