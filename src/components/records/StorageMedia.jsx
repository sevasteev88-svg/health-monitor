import React, { useState, useEffect } from 'react';
import { P } from '../../constants/index.js';
import { getFileUrl } from './recordsConstants.js';

const isImageItem = (item, resolvedUrl) => {
  if (item?.data?.startsWith("data:image")) return true;
  const nameOrUrl = (item?.name || item?.path || resolvedUrl || "").split("?")[0];
  return /\.(jpg|jpeg|png|gif|webp|heic)$/i.test(nameOrUrl);
};

export function StorageThumb({ item, size = 56, onClick }) {
  const [src, setSrc] = useState(item?.url || item?.data || null);

  useEffect(() => {
    let active = true;
    if (item?.path) {
      getFileUrl(item.path, item.url || item.data).then((fresh) => {
        if (active && fresh) setSrc(fresh);
      });
    } else {
      setSrc(item?.url || item?.data || null);
    }
    return () => { active = false; };
  }, [item?.path, item?.url, item?.data]);

  const handleClick = async () => {
    let url = src;
    if (item?.path) {
      url = (await getFileUrl(item.path, url)) || url;
    }
    if (url && onClick) onClick(url);
  };

  if (!src) {
    return (
      <div style={{
        width: size, height: size, borderRadius: 6, background: P.bg,
        border: `1px solid ${P.border}`, display: "flex", alignItems: "center",
        justifyContent: "center", fontSize: 12, color: P.textLight,
      }}>🖼</div>
    );
  }

  return (
    <img
      src={src}
      alt={item?.name || "preview"}
      onClick={handleClick}
      style={{
        width: size, height: size, objectFit: "cover", borderRadius: 6,
        cursor: onClick ? "pointer" : "default", border: `1px solid ${P.border}`,
      }}
    />
  );
}

export function StorageFileChip({ item, onOpenImg }) {
  const [opening, setOpening] = useState(false);

  const handleOpen = async (e) => {
    e.stopPropagation();
    setOpening(true);
    try {
      const url = item?.path
        ? await getFileUrl(item.path, item.url || item.data)
        : (item?.url || item?.data);
      if (!url) return;
      if (isImageItem(item, url) && onOpenImg) {
        onOpenImg(url);
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
    } finally {
      setOpening(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      disabled={opening}
      style={{
        background: P.sandLight, border: `1px solid ${P.border}`, borderRadius: 8,
        padding: "4px 9px", fontSize: 11, color: P.textMid, fontWeight: 600,
        cursor: opening ? "wait" : "pointer", fontFamily: "inherit",
        display: "inline-flex", alignItems: "center", gap: 4,
      }}
    >
      <span>{isImageItem(item, item?.url) ? "🖼" : "📎"}</span>
      <span>{item?.name || "Файл"}</span>
    </button>
  );
}
