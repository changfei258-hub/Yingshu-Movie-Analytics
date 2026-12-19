/* 首页总览看板：把 11 块详情屏全部缩略成卡片，点一张进一屏
   实现方式：让每块屏短暂"现身"（visibility:hidden + display:block）拿到真实尺寸，
   把各图 canvas 按比例重绘到卡片画布上，再恢复隐藏。
   好处是缩略图就是真图，不依赖任何截图工具，也不用手写 11 份预览图。 */

import { current as themeName } from "../core/theme.js";
import { setInstant } from "../core/registry.js";
import { N, fullYears } from "../utils.js";
import { summary as opsSummary } from "./opsPanel.js";
import { summary as insSummary } from "./insight.js";

const state = { renderers: [], onPick: null };
const screens = () => [...document.querySelectorAll(".screen")];

/** 由 main.js 注入：详情屏的绘制函数表 + 点击回调 */
export function setup(o) {
  Object.assign(state, o);
}

/* ---------- 每块屏的关键数字（卡片右上角） ---------- */
function statFor(i, D) {
  try {
    switch (i) {
      case 1: {
        const k = D.trend.years.indexOf(2025);
        return k >= 0 ? `2025 票房 ${D.trend.box[k]} 亿 · 均价 ${D.kpi.avg_price} 元` : "";
      }
      case 2: {
        const g = D.genre.rank[0];
        const s = D.schedule.summary.find(x => x.schedule_name === "暑期档");
        return g ? `${g.name} ${g.box.toFixed(0)} 亿 · 暑期档 ${s ? N(s.box).toFixed(0) : "-"} 亿` : "";
      }
      case 3: {
        const c = D.quadrant.conv["高"];
        const rows = D.band.cells.filter(x => x.rb === "8分以上");
        const n = rows.reduce((a, b) => a + b.c, 0);
        return c ? `高口碑转化 ${c.rate}% · 8 分以上 ${n} 部` : "";
      }
      case 4: {
        const h = D.concentration.hhi["2025"];
        const yrs = fullYears([...new Set(D.region.rows.map(r => r.year_num))]);
        const last = D.region.rows.find(r => String(r.is_domestic) === "1" && N(r.year_num) === N(yrs[yrs.length - 1]));
        return h ? `2025 HHI ${Math.round(h)} · 国产份额 ${last ? (N(last.share) * 100).toFixed(0) : "-"}%` : "";
      }
      case 5: {
        const arr = D.top.data["2025"] || [];
        const m = arr[0];
        return m ? `冠军 ${m.name} ${m.box} 亿` : "";
      }
      case 6:
        return opsSummary();
      case 7:
        return insSummary();
      default:
        return "";
    }
  } catch (e) {
    return "";
  }
}

/* ---------- 把一块屏画进卡片 ---------- */
function paint(screenEl, canvas) {
  const dark = themeName() === "dark";
  const g = canvas.getContext("2d");
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return;

  // 高清屏按 2 倍存图
  const dpr = 2;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);

  const sr = screenEl.getBoundingClientRect();
  if (!sr.width) return;
  // 等比缩放 + 居中：卡片宽高比和整屏不一致（第二行两张卡更宽），
  // 按 sx/sy 分开缩会把图拉扁，看起来像另一套图；统一用较小的缩放比，两侧留底色。
  const k = Math.min(w / sr.width, h / sr.height);
  const ox = (w - sr.width * k) / 2;
  const oy = (h - sr.height * k) / 2;
  const X = v => ox + (v - sr.left) * k;
  const Y = v => oy + (v - sr.top) * k;
  const S = v => v * k;

  g.fillStyle = dark ? "rgba(5,14,34,.92)" : "rgba(246,250,255,.96)";
  g.fillRect(0, 0, w, h);

  // 面板底色，让缩略图有版式感
  screenEl.querySelectorAll(".panel").forEach(p => {
    const r = p.getBoundingClientRect();
    const x = X(r.left);
    const y = Y(r.top);
    const pw = S(r.width);
    const ph = S(r.height);
    g.fillStyle = dark ? "rgba(12,28,58,.9)" : "rgba(255,255,255,.95)";
    g.fillRect(x, y, pw, ph);
    g.strokeStyle = dark ? "rgba(64,140,255,.28)" : "rgba(40,110,210,.22)";
    g.lineWidth = 1;
    g.strokeRect(x + .5, y + .5, pw - 1, ph - 1);
  });

  // 真实图表内容
  screenEl.querySelectorAll(".chart canvas").forEach(c => {
    if (!c.width || !c.height) return;
    const r = c.getBoundingClientRect();
    try {
      g.drawImage(c, X(r.left), Y(r.top), S(r.width), S(r.height));
    } catch (e) { /* 个别画布跨域/未就绪，跳过 */ }
  });

  // 非图表的 DOM 区块（第 6 屏的表格、体检卡、调度链路）：缩略图里画成淡色数据行，
  // 否则那一格会是一片空白，看不出这块屏有内容
  screenEl.querySelectorAll(".ops-runs, .ops-checks, .ops-flow, .ins-list, .adv-box").forEach(el => {
    const r = el.getBoundingClientRect();
    const x = X(r.left);
    const y = Y(r.top);
    const w = S(r.width);
    const h = S(r.height);
    if (w <= 1 || h <= 1) return;
    g.fillStyle = dark ? "rgba(36,211,255,.05)" : "rgba(11,143,214,.05)";
    g.fillRect(x, y, w, h);
    g.strokeStyle = dark ? "rgba(64,140,255,.2)" : "rgba(40,110,210,.16)";
    g.lineWidth = 1;
    const step = Math.max(4, Math.round(9 * k));
    for (let yy = y + step; yy < y + h - 1; yy += step) {
      g.beginPath();
      g.moveTo(x + 2, yy + .5);
      g.lineTo(x + w - 2, yy + .5);
      g.stroke();
    }
  });
}

/* ---------- 入口 ---------- */
export function render(D, pages, titles) {
  const deck = document.getElementById("deck");
  if (!deck) return;
  deck.innerHTML = "";

  const list = screens();
  const built = [];   // 先全部建卡，让网格排版稳定，再统一画图（否则第一张会按整屏高度画）

  setInstant(true);   // 关掉动画，缩略图才能截到终态

  // 总览墙只放 01—05 五个业务板块；数据运维（6）与结论与建议（7）不进总览，
  // 需要时从左侧目录第 06/07 项或按数字键 6、7 单独调出
  const SKIP = new Set([6, 7]);

  for (let i = 1; i < list.length; i++) {
    if (SKIP.has(i)) continue;
    const s = list[i];

    // 临时显示，保证 echarts 容器有真实尺寸
    const wasOn = s.classList.contains("on");
    if (!wasOn) { s.style.visibility = "hidden"; s.classList.add("on"); }

    if (state.renderers[i]) {
      try { state.renderers[i](D); } catch (e) { console.error("屏 " + i + " 绘制失败", e); }
    }

    const card = document.createElement("div");
    card.className = "card";
    card.dataset.i = i;
    card.innerHTML =
      `<div class="card-hd"><i class="no">${String(i).padStart(2, "0")}</i>` +
      `<b>${titles[i] || pages[i] || ""}</b>` +
      `<em>${statFor(i, D)}</em></div>` +
      `<div class="card-body"><canvas></canvas></div>` +
      `<div class="card-ft">点击查看详情 <span>→</span></div>`;
    deck.appendChild(card);

    card.onclick = () => { if (state.onPick) state.onPick(i); };
    built.push({ screen: s, canvas: card.querySelector("canvas"), wasOn });
  }

  // 两趟绘制：此时 11 张卡都已入 DOM，网格行高已定型，各屏也仍在显示态（不可见但占位）
  built.forEach(b => paint(b.screen, b.canvas));

  setInstant(false);

  // 恢复隐藏状态
  built.forEach(b => {
    if (!b.wasOn) { b.screen.classList.remove("on"); b.screen.style.visibility = ""; }
  });
}
