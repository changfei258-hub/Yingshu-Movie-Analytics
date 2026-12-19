/* 导出当前屏为 PNG：写报告、贴 PPT、留档都用它
   原理：DOM 里的文字（面板标题、KPI 数字）用 canvas fillText 重描一遍，
   图表部分直接把各 ECharts 的 canvas 按位置贴上去，输出 2 倍分辨率。 */

import { current as themeName } from "./theme.js";

const dark = () => themeName() === "dark";

function look() {
  return dark()
    ? { bg: "#050e22", panel: "rgba(12,28,58,.92)", line: "rgba(84,150,255,.30)",
        head: "#eaf4ff", sub: "#88addd", foot: "#6d8fbe" }
    : { bg: "#f4f8ff", panel: "rgba(255,255,255,.96)", line: "rgba(40,110,210,.22)",
        head: "#0c2a4f", sub: "#41648f", foot: "#5a7597" };
}

const FONT = '"Microsoft YaHei","Microsoft YaHei UI",sans-serif';

/** 合成一块 .screen：返回 canvas（2 倍图） */
export function composite(screenEl) {
  const r = screenEl.getBoundingClientRect();
  if (!r.width || !r.height) return null;

  const S = 2;
  const cv = document.createElement("canvas");
  cv.width = Math.round(r.width * S);
  cv.height = Math.round(r.height * S);
  const g = cv.getContext("2d");
  g.scale(S, S);

  const C = look();
  g.fillStyle = C.bg;
  g.fillRect(0, 0, r.width, r.height);

  const rel = el => {
    const b = el.getBoundingClientRect();
    return { x: b.left - r.left, y: b.top - r.top, w: b.width, h: b.height };
  };

  // 1) 面板 / 卡片：底色 + 描边 + 标题
  screenEl.querySelectorAll(".panel, .card").forEach(el => {
    const b = rel(el);
    if (!b.w || !b.h) return;
    g.fillStyle = C.panel;
    g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.line;
    g.lineWidth = 1;
    g.strokeRect(b.x + .5, b.y + .5, b.w - 1, b.h - 1);

    const t = el.querySelector(".p-title b") || el.querySelector(".card-hd b");
    if (t && t.textContent.trim()) {
      g.fillStyle = C.head;
      g.font = `600 15px ${FONT}`;
      g.textAlign = "left";
      g.fillText(t.textContent.trim(), b.x + 30, b.y + 26);
    }
    const s = el.querySelector(".p-title span") || el.querySelector(".card-hd em");
    if (s && s.textContent.trim()) {
      g.fillStyle = C.sub;
      g.font = `12px ${FONT}`;
      g.textAlign = "right";
      g.fillText(s.textContent.trim(), b.x + b.w - 18, b.y + 26);
      g.textAlign = "left";
    }
  });

  // 2) KPI 卡（首屏四格大字）
  screenEl.querySelectorAll(".cell").forEach(el => {
    const b = rel(el);
    if (!b.w || !b.h) return;
    g.fillStyle = C.panel;
    g.fillRect(b.x, b.y, b.w, b.h);
    g.strokeStyle = C.line;
    g.strokeRect(b.x + .5, b.y + .5, b.w - 1, b.h - 1);

    const k = el.querySelector(".k");
    const v = el.querySelector(".v em");
    const u = el.querySelector(".v i");
    g.textAlign = "left";
    if (k) {
      g.fillStyle = C.sub;
      g.font = `12px ${FONT}`;
      g.fillText(k.textContent.trim(), b.x + 16, b.y + 22);
    }
    if (v) {
      g.fillStyle = C.head;
      g.font = `700 34px ${FONT}`;
      g.fillText(v.textContent.trim(), b.x + 16, b.y + 66);
      if (u) {
        const w = g.measureText(v.textContent.trim()).width;
        g.fillStyle = C.sub;
        g.font = `13px ${FONT}`;
        g.fillText(u.textContent.trim(), b.x + 22 + w, b.y + 66);
      }
    }
  });

  // 3) 图表：按位置贴 canvas（ECharts 的画布已是高清位图）
  screenEl.querySelectorAll(".chart canvas, .card-body canvas").forEach(c => {
    if (!c.width || !c.height) return;
    const b = rel(c);
    try { g.drawImage(c, b.x, b.y, b.w, b.h); } catch (e) { /* 未就绪就跳过 */ }
  });

  // 4) 右下角水印，方便报告里注明来源
  g.fillStyle = C.foot;
  g.font = `12px ${FONT}`;
  g.textAlign = "right";
  g.fillText("映数 · Hive movie_dw_cf → MySQL movie_ads_cf", r.width - 16, r.height - 10);
  g.textAlign = "left";

  return cv;
}

/** 导出第 i 屏，文件名带屏名与时间 */
export function exportScreen(i, title) {
  const el = document.querySelectorAll(".screen")[i];
  if (!el) return false;
  const cv = composite(el);
  if (!cv) return false;

  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;

  const a = document.createElement("a");
  a.download = `映数-${String(i).padStart(2, "0")}-${title}-${stamp}.png`;
  a.href = cv.toDataURL("image/png");
  a.click();
  return true;
}
