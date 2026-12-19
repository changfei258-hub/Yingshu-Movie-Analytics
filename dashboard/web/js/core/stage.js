/* 舞台控制：等比缩放、左侧导航、翻屏、键盘、自动轮播、时钟
   第 0 项是全站总览（缩略卡），1—11 是详情屏 */

import { resizeAll } from "./registry.js";

/** 8 个条目：首页总览 + 5 个分析板块 + 数据运维 + 结论与建议 */
export const PAGES = [
  "全站总览",
  "市场大盘",
  "档期与类型",
  "口碑与分档",
  "结构与集中",
  "头部与榜单",
  "数据运维",
  "结论与建议",
];

const stage = document.getElementById("stage");
const side = document.getElementById("side");

let cur = 0;
const rendered = {};     // 每屏首次进入才绘制，切回来只重算尺寸
let renderers = [];      // 下标与屏的顺序一致
let data = null;
let timer = null;
let playing = false;

const PLAY_MS = 12000;

/** 轮播只在总览 + 5 个业务板块之间转（0—5）；运维屏、结论与建议屏不参与自动轮播 */
const LAST_BIZ = 5;

function fit() {
  const k = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
  stage.style.transform = `translate(-50%,-50%) scale(${k})`;
}

const screens = () => [...document.querySelectorAll(".screen")];

/** 切到第 i 屏 */
export function show(i) {
  const list = screens();
  cur = (i + list.length) % list.length;

  clearFocus();                 // 换屏时退出放大态
  list.forEach((s, k) => s.classList.toggle("on", k === cur));
  [...side.querySelectorAll("a")].forEach((a, k) => a.classList.toggle("on", k === cur));

  // 地址栏同步 #序号：刷新页面、发给同学都能直接落到同一屏
  try { history.replaceState(null, "", "#" + cur); } catch (e) { /* file:// 下忽略 */ }

  if (renderers[cur] && !rendered[cur]) {
    renderers[cur](data);
    rendered[cur] = true;
  }
  resizeAll();
}

export function currentIndex() {
  return cur;
}

/** 单图放大：点面板标题铺满整屏，再点一次（或 Esc）还原 */
function clearFocus() {
  const f = document.querySelector(".panel.focus");
  if (f) { f.classList.remove("focus"); resizeAll(); }
  return !!f;
}

function toggleFocus(panel) {
  const on = panel.classList.contains("focus");
  document.querySelectorAll(".panel.focus").forEach(x => x.classList.remove("focus"));
  if (!on) panel.classList.add("focus");
  resizeAll();
}

/** 主题切换后：清标记并重画当前屏（总览会重建缩略卡） */
export function reset() {
  Object.keys(rendered).forEach(k => delete rendered[k]);
  show(cur);
}

/** 重新取数后替换数据 */
export function setData(next) {
  data = next;
  Object.keys(rendered).forEach(k => delete rendered[k]);
  show(cur);
}

export function setAutoplay(on) {
  playing = !!on;
  if (timer) { clearInterval(timer); timer = null; }
  if (playing) timer = setInterval(() => show(cur >= LAST_BIZ ? 0 : cur + 1), PLAY_MS);
  return playing;
}

export function toggleFullscreen() {
  if (document.fullscreenElement) {
    document.exitFullscreen();
    return false;
  }
  document.documentElement.requestFullscreen();
  return true;
}

/**
 * 初始化舞台
 * @param {Array} list  绘制函数数组，下标与屏顺序一致（0 = 总览）
 * @param {Object} snapshot 整包数据
 */
export function initStage(list, snapshot) {
  renderers = list || [];
  data = snapshot || null;

  // 左侧导航
  PAGES.forEach((p, i) => {
    const a = document.createElement("a");
    a.innerHTML = `<i>${String(i).padStart(2, "0")}</i><span>${p}</span>`;
    a.onclick = () => show(i);
    side.appendChild(a);
  });

  // 目录下面那段空白原来一直空着，放快捷键说明：答辩时评委会问"怎么翻屏"
  const keys = document.createElement("div");
  keys.className = "side-keys";
  keys.innerHTML =
    `<div class="sk-cap">快 捷 键</div>` +
    `<div class="sk-row"><kbd>0</kbd><kbd>—</kbd><kbd>7</kbd><span>直达各屏</span></div>` +
    `<div class="sk-row"><kbd>←</kbd><kbd>→</kbd><span>翻屏</span></div>` +
    `<div class="sk-row"><kbd>/</kbd><span>搜影片 / 演员</span></div>` +
    `<div class="sk-row"><kbd>Esc</kbd><span>回总览</span></div>` +
    `<div class="sk-row"><kbd>⤢</kbd><span>点标题放大单图</span></div>`;
  side.appendChild(keys);

  document.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === " ") show(cur + 1);
    if (e.key === "ArrowLeft") show(cur - 1);
    if (e.key === "Escape") { if (!clearFocus()) show(0); }   // 先退出放大，再回总览
    if (/^[0-9]$/.test(e.key)) show(Number(e.key));   // 0—9 直达
  });

  // 点面板标题 → 该图铺满（答辩时讲某一张图很方便）
  document.getElementById("main").addEventListener("click", e => {
    const t = e.target.closest(".p-title");
    if (!t) return;
    const p = t.closest(".panel");
    if (p) toggleFocus(p);
  });

  window.addEventListener("resize", () => {
    fit();
    resizeAll();
  });

  const clock = document.getElementById("clock");
  const tick = () => {
    const d = new Date();
    const p = n => String(n).padStart(2, "0");
    clock.textContent = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ` +
                        `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
  };
  tick();
  setInterval(tick, 1000);

  fit();
}
