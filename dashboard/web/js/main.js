/* 前端入口：取数 → 建组件 → 注册 6 屏 → 接页头按钮（刷新 / 导出 / 主题 / 轮播 / 全屏）
   新增一屏：写 js/charts/pXX_xxx.js → main.js 里 import 并登记 → stage.js 的 PAGES 加名字 */

import { loadSnapshot } from "./api.js";
import { initStage, show, reset, setData, setAutoplay, toggleFullscreen, currentIndex, PAGES } from "./core/stage.js";
import { disposeAll } from "./core/registry.js";
import { exportScreen } from "./core/exportPng.js";
import { buildReport } from "./core/exportReport.js";
import * as theme from "./core/theme.js";

import { buildKPI } from "./components/kpi.js";
import * as overview from "./components/overview.js";
import { buildTicker } from "./components/ticker.js";
import { buildYearButtons } from "./components/yearSwitch.js";
import { buildMovieFinder } from "./components/movieFinder.js";

import { render as p1 } from "./charts/p1_market.js";
import { render as p2 } from "./charts/p2_price.js";
import { render as p3 } from "./charts/p3_schedule.js";
import { render as p4 } from "./charts/p4_genre.js";
import { render as p5 } from "./charts/p5_rating.js";
import { render as p6 } from "./charts/p6_band.js";
import { render as p7 } from "./charts/p7_region.js";
import { render as p8 } from "./charts/p8_concentration.js";
import { render as p9 } from "./charts/p9_top_schedule.js";
import { render as p10, drawTop } from "./charts/p10_ranking.js";
import { render as p11, prefetch as p11Prefetch } from "./components/opsPanel.js";
import { render as p12 } from "./components/insight.js";

/* 下标 = 屏的顺序：0 是全站总览，1—5 是五个板块，一个板块里画 4—5 张图 */
const RENDERERS = [
  (D) => overview.render(D, PAGES, PAGES),
  (D) => { p1(D); p2(D); },   // 市场大盘
  (D) => { p3(D); p4(D); },   // 档期与类型
  (D) => { p5(D); p6(D); },   // 口碑与分档
  (D) => { p7(D); p8(D); },   // 结构与集中
  (D) => { p9(D); p10(D); },  // 头部与榜单
  () => { p11(); },           // 数据运维（自己拉 /api/ops/status）
  (D) => { p12(D); },         // 结论与建议（结论来自 snapshot，建议按选择查 /api/movies）
];

/** 顶部提示：后端没起来时给个明确说法，而不是白屏 */
function showError(msg) {
  document.body.insertAdjacentHTML("beforeend",
    `<div style="position:fixed;inset:0;display:flex;align-items:center;justify-content:center;
       background:#04070f;color:#ff5fa2;font-size:18px;z-index:99;text-align:center;line-height:2">
       ${msg}<br><span style="font-size:14px;color:#7f9dd0">
       请先双击「启动大屏.bat」，再访问 http://127.0.0.1:8000</span>
     </div>`);
}

/** 右下角小提示（搜索命中、导出成功这类反馈） */
function toast(text) {
  let el = document.getElementById("toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.getElementById("stage").appendChild(el);
  }
  el.textContent = text;
  el.classList.add("on");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove("on"), 2200);
}

/** 主题按钮文案跟随当前主题 */
function syncThemeBtn() {
  const btn = document.getElementById("btnTheme");
  const isDark = theme.current() === "dark";
  btn.querySelector("i").textContent = isDark ? "◐" : "☀";
  btn.querySelector("span").textContent = isDark ? "夜间" : "日间";
}

function bindControls() {
  // 昼夜切换：改 CSS 变量 + 重建图表（配色对象已更新）
  document.getElementById("btnTheme").onclick = () => {
    theme.toggle();
    disposeAll();
    reset();
    syncThemeBtn();
  };

  // 重新取数（不刷新页面，直接换数据重绘）
  const btnRefresh = document.getElementById("btnRefresh");
  btnRefresh.onclick = async () => {
    btnRefresh.classList.add("on");
    try {
      const next = await loadSnapshot();
      buildKPI(next);
      buildTicker(next);
      buildYearButtons(next, y => drawTop(y));
      disposeAll();
      setData(next);
      if (window.__dash) window.__dash.data = next;
      stamp();
      toast("数据已刷新");
    } catch (e) {
      btnRefresh.querySelector("span").textContent = "失败";
      setTimeout(() => { btnRefresh.querySelector("span").textContent = "刷新"; }, 1500);
    } finally {
      setTimeout(() => btnRefresh.classList.remove("on"), 600);
    }
  };

  // 导出当前屏 PNG（报告配图 / 答辩直接用）
  const btnExport = document.getElementById("btnExport");
  btnExport.onclick = () => {
    const i = currentIndex();
    const ok = exportScreen(i, PAGES[i] || "看板");
    btnExport.querySelector("span").textContent = ok ? "已导出" : "失败";
    if (ok) toast("已导出当前屏 PNG");
    setTimeout(() => { btnExport.querySelector("span").textContent = "截图"; }, 1200);
  };

  // 导出影片明细 CSV：跟着检索浮层当前的筛选条件走，没筛就是全量
  const btnCsv = document.getElementById("btnCsv");
  btnCsv.onclick = () => {
    const q = window.__ysQuery || {};
    const qs = new URLSearchParams();
    if (q.kw) qs.set("kw", q.kw);
    if (q.year) qs.set("year", q.year);
    if (q.genre && q.genre !== "全部") qs.set("genre", q.genre);
    if (q.period && q.period !== "全部") qs.set("period", q.period);
    const url = "/api/movies/export" + (qs.toString() ? "?" + qs.toString() : "");
    window.open(url, "_blank");
    toast("已导出 CSV：当前筛选条件下的影片明细");
  };

  // 生成图文报告（新窗口，浏览器里另存为 PDF）
  const btnReport = document.getElementById("btnReport");
  btnReport.onclick = async () => {
    if (btnReport.dataset.busy) return;
    btnReport.dataset.busy = "1";
    btnReport.querySelector("span").textContent = "生成中";
    try {
      const ok = await buildReport(window.__dash && window.__dash.data);
      btnReport.querySelector("span").textContent = ok ? "已生成" : "被拦截";
      toast(ok ? "报告已在新窗口打开，Ctrl+P 存 PDF" : "浏览器拦截了弹窗，请允许弹出窗口后重试");
    } catch (e) {
      btnReport.querySelector("span").textContent = "失败";
      toast("报告生成失败：" + e.message);
    } finally {
      delete btnReport.dataset.busy;
      setTimeout(() => { btnReport.querySelector("span").textContent = "报告"; }, 1600);
    }
  };

  // 自动轮播
  const btnPlay = document.getElementById("btnPlay");
  btnPlay.onclick = () => {
    const on = setAutoplay(!btnPlay.classList.contains("on"));
    btnPlay.classList.toggle("on", on);
    btnPlay.querySelector("i").textContent = on ? "❚❚" : "▶";
  };

  // 全屏
  document.getElementById("btnFull").onclick = () => {
    try { toggleFullscreen(); } catch (e) { /* 部分浏览器需用户手势，忽略 */ }
  };

  // 当前登录人 + 退出：清掉令牌回登录页
  const who = document.getElementById("whoName");
  if (who) who.textContent = sessionStorage.getItem("ys_user") || localStorage.getItem("ys_user") || "cf";
  const btnLogout = document.getElementById("btnLogout");
  if (btnLogout) btnLogout.onclick = () => {
    ["ys_token", "ys_user"].forEach(k => {
      sessionStorage.removeItem(k);
      localStorage.removeItem(k);
    });
    location.replace("login.html");
  };
}

/** 搜索命中一部片：跳到榜单屏，并把榜单切到它的年份 */
function pickMovie(m) {
  show(5);
  const y = m.year;
  drawTop(y);
  const tag = document.getElementById("topYearTag");
  if (tag) tag.textContent = y;
  toast(`已定位《${m.name}》· ${y} 年榜单 · ${m.rate} 分 / ${m.box} 亿`);
}

/** 页脚记录数据更新时刻 */
function stamp() {
  const el = document.getElementById("updTime");
  const d = new Date();
  const p = n => String(n).padStart(2, "0");
  if (el) el.textContent = `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

async function boot() {
  theme.restore();
  syncThemeBtn();
  bindControls();

  let D;
  try {
    D = await loadSnapshot();
  } catch (e) {
    showError("后端未启动或取数失败：" + e.message);
    return;
  }

  buildKPI(D);
  buildTicker(D);
  buildYearButtons(D, y => drawTop(y));
  // 数据运维屏的状态先拉好，总览缩略卡才能截到真图表
  await p11Prefetch();
  // 影片检索浮层：点侧栏搜索框或按 / 打开，选中的片可以"在年度榜单里定位"
  buildMovieFinder(pickMovie);

  // 总览页需要知道"点卡片跳哪一屏"，所以在 initStage 之前注入
  overview.setup({ renderers: RENDERERS, onPick: show });

  initStage(RENDERERS, D);
  // 支持 #5 这种深链，直接落到某一屏；没有就回总览
  const start = parseInt((location.hash || "").replace("#", ""), 10);
  show(Number.isInteger(start) ? start : 0);
  stamp();

  // 调试口：控制台 __dash.show(5) / __dash.data
  window.__dash = { show, current: currentIndex, data: D, renderers: RENDERERS, theme, exportScreen };
}

boot();
