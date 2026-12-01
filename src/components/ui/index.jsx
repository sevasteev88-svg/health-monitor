import React, { useEffect } from 'react';
import { P } from '../../constants';
import { statusBg, statusColor } from '../../utils';

export const Card = ({ children, style = {}, onClick }) => (
  <div onClick={onClick} style={{
    background: P.card, borderRadius: 16, padding: "14px 16px",
    boxShadow: "0 1px 4px rgba(44,40,37,0.07)", marginBottom: 10,
    cursor: onClick ? "pointer" : "default", ...style,
  }}>{children}</div>
);

export const Btn = ({ children, color = P.green, textColor = "#fff", outline = false, onClick, style = {}, disabled = false, type = "button" }) => (
  <button type={type} onClick={onClick} disabled={disabled} style={{
    background: outline ? "transparent" : color,
    color: outline ? color : textColor,
    border: outline ? `1.5px solid ${color}` : "none",
    borderRadius: 14, padding: "12px 18px",
    fontSize: 14, fontWeight: 700, cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1, transition: "all 0.15s", fontFamily: "inherit",
    minHeight: 44, display: "inline-flex", alignItems: "center", justifyContent: "center", ...style,
  }}>{children}</button>
);

export const Badge = ({ label, color, bg }) => (
  <span style={{
    background: bg, color, borderRadius: 10, padding: "3px 10px",
    fontSize: 11, fontWeight: 700, display: "inline-block",
  }}>{label}</span>
);

export const SectionLabel = ({ children, style = {} }) => (
  <div style={{ fontSize: 11, fontWeight: 700, color: P.textMid, letterSpacing: 0.5, marginBottom: 8, textTransform: "uppercase", ...style }}>
    {children}
  </div>
);

export const Modal = ({ open, onClose, title, children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === "Escape") onClose?.(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" style={{
      position: "fixed", inset: 0, background: "rgba(44,40,37,0.5)",
      display: "flex", alignItems: "flex-end", justifyContent: "center",
      zIndex: 1000, padding: "0 0 0 0",
    }} onClick={onClose}>
      <div onClick={e => e.stopPropagation()} style={{
        background: P.bg, borderRadius: "24px 24px 0 0",
        padding: "20px 20px 32px", width: "100%", maxWidth: 420,
        maxHeight: "90vh", overflowY: "auto",
        boxShadow: "0 -4px 24px rgba(44,40,37,0.12)",
        animation: "slideUp 0.2s ease",
      }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: P.text }}>{title}</div>
          <button type="button" onClick={onClose} style={{
            background: P.border, border: "none", borderRadius: "50%",
            width: 28, height: 28, fontSize: 14, cursor: "pointer", color: P.textMid,
          }}>✕</button>
        </div>
        {children}
      </div>
    </div>
  );
};

export const Field = ({ label, value, onChange, type = "text", placeholder = "", min, max, step }) => (
  <div style={{ marginBottom: 12 }}>
    <div style={{ fontSize: 11, fontWeight: 600, color: P.textMid, marginBottom: 4 }}>{label}</div>
    <input type={type} value={value} onChange={e => onChange(e.target.value)}
      placeholder={placeholder} min={min} max={max} step={step}
      style={{
        width: "100%", padding: "10px 12px", borderRadius: 12,
        border: `1.5px solid ${P.border}`, background: P.card,
        fontSize: 15, color: P.text, outline: "none", boxSizing: "border-box",
        fontFamily: "inherit",
      }} />
  </div>
);

export const Ring = ({ pct, size = 72, stroke = 5, color = P.green, trackColor = "#D5E8DA", label }) => {
  const r = (size - stroke * 2) / 2;
  const circ = 2 * Math.PI * r;
  const cx = size / 2, cy = size / 2;
  return (
    <svg width={size} height={size} style={{ flexShrink: 0 }}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={trackColor} strokeWidth={stroke} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={stroke}
        strokeDasharray={circ} strokeDashoffset={circ * (1 - Math.min(pct, 1))}
        strokeLinecap="round" transform={`rotate(-90 ${cx} ${cy})`} />
      <text x={cx} y={cy + 5} textAnchor="middle" fontSize={13} fontWeight={700} fill={color}>
        {Math.round(pct * 100)}%
      </text>
    </svg>
  );
};

export const VitalTile = ({ icon, label, value, unit, status, sub, onClick }) => (
  <div onClick={onClick} style={{
    background: statusBg(status), borderRadius: 16, padding: "12px 14px",
    position: "relative", cursor: "pointer", userSelect: "none", minHeight: 88,
    display: "flex", flexDirection: "column", justifyContent: "space-between",
    boxShadow: "0 1px 3px rgba(44,40,37,0.03)", transition: "transform 0.1s ease",
  }}>
    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 2 }}>
        <div style={{ fontSize: 24 }}>{icon}</div>
        <div style={{
          width: 9, height: 9, borderRadius: "50%", background: statusColor(status), marginTop: 2,
        }} />
      </div>
      <div style={{ fontSize: 12, color: P.textMid, fontWeight: 600 }}>{label}</div>
    </div>
    <div style={{ marginTop: 2 }}>
      {value ? (
        <>
          <div style={{ fontSize: 21, fontWeight: 800, color: P.text, lineHeight: 1.2 }}>{value}</div>
          <div style={{ fontSize: 11, color: P.textMid, fontWeight: 500 }}>{unit}</div>
          {sub && <div style={{ fontSize: 10, color: P.textLight, marginTop: 2 }}>{sub}</div>}
        </>
      ) : (
        <div style={{ fontSize: 14, color: P.textLight, marginTop: 4 }}>—</div>
      )}
    </div>
  </div>
);
