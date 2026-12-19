/* 组件：影片检索浮层
   片名输入 + 年份 / 类型 / 档期 三行筛选 → 左侧结果列表，点一条右侧出详情
   入口：点左侧栏的搜索框、按 / 或 Ctrl+K；Esc 关闭 */

import { searchMovies, movieFilters, movieDetail } from "../api.js";
import { renderDetail, placeholder } from "./movieDetail.js";
import { openCompare } from "./movieCompare.js";
import { favs, isFav, toggleFav, dropFav, history, pushHistory, clearHistory } from "../core/store.js";

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** 票房接口给的是亿元、人次给的是人；不足 0.01 亿的批次换成万元，避免出现 0.00 亿 */
const fmtBox = v => {
  const y = Number(v) || 0;
  if (y >= 0.01) return y.toFixed(2) + " 亿";
  if (y > 0) return Math.round(y * 10000) + " 万";
  return "0";
};

export function buildMovieFinder(onLocate) {
  // ---- 建 DOM（只建一次）----
  const mask = document.createElement("div");
  mask.className = "mv-mask";
  mask.innerHTML = `
    <div class="mv-box">
      <div class="mv-left">
        <div class="mv-head">
          <div class="mv-input">
            <i>⌕</i>
            <input id="mvKw" type="text" placeholder="片名 / 演员 / 导演，回车检索" autocomplete="off" />
            <b id="mvFavBtn" class="mv-favbtn" title="我的关注">★</b>
          </div>
        </div>
        <div class="mv-filters" id="mvFilters">
          <div class="mv-row"><span class="lab">年份</span><div class="mv-chips" data-k="year"></div></div>
          <div class="mv-row"><span class="lab">类型</span><div class="mv-chips" data-k="genre"></div></div>
          <div class="mv-row"><span class="lab">档期</span><div class="mv-chips" data-k="period"></div></div>
        </div>
        <div class="mv-hist" id="mvHist"></div>
        <div class="mv-count" id="mvCount">正在取候选值…</div>
        <div class="mv-list" id="mvList"></div>
        <div class="mv-dock" id="mvDock"></div>
      </div>
      <div class="mv-right" id="mvRight">${placeholder()}</div>
    </div>`;
  document.getElementById("stage").appendChild(mask);

  const $kw = mask.querySelector("#mvKw");
  const $list = mask.querySelector("#mvList");
  const $right = mask.querySelector("#mvRight");
  const $count = mask.querySelector("#mvCount");
  const $hist = mask.querySelector("#mvHist");
  const $dock = mask.querySelector("#mvDock");

  const state = { kw: "", year: 0, genre: "全部", period: "全部", onlyFav: false, items: [], idx: -1, cur: null, picked: [] };
  let filterData = null;
  let timer = 0;

  // ---- 筛选 chips ----
  function chips(key, values) {
    return [`<button class="mv-chip${(key === "year" ? state.year === 0 : state[key] === "全部") ? " on" : ""}"
        data-k="${key}" data-v="">全部</button>`]
      .concat(values.map(v =>
        `<button class="mv-chip${(key === "year" ? state.year === Number(v) : state[key] === v) ? " on" : ""}"
           data-k="${key}" data-v="${esc(v)}">${esc(v)}</button>`))
      .join("");
  }

  function drawFilters() {
    if (!filterData) return;
    // 年份太多，只留近 12 年（2015 起），早期零星影片用搜索或"全部"兜
    const years = filterData.years.map(r => r.y).filter(y => y >= 2015);
    mask.querySelector('[data-k="year"].mv-chips').innerHTML = chips("year", years);
    mask.querySelector('[data-k="genre"].mv-chips').innerHTML = chips("genre", filterData.genres.slice(0, 8).map(r => r.g));
    mask.querySelector('[data-k="period"].mv-chips').innerHTML = chips("period", filterData.periods.map(r => r.p));
  }

  mask.querySelector("#mvFilters").addEventListener("click", e => {
    const b = e.target.closest(".mv-chip");
    if (!b) return;
    const k = b.dataset.k;
    const v = b.dataset.v;
    if (k === "year") state.year = v ? Number(v) : 0;
    else state[k] = v || "全部";
    drawFilters();
    load();
  });

  // ---- 结果列表 ----
  /* 关键词命中的是主演还是导演时，在第二行尾巴上点名一句：
     否则搜「吴京」出来一堆片名里没这两个字的结果，看着像没生效 */
  function hitNote(m, kw) {
    if (!kw) return "";
    if (String(m.name || "").includes(kw)) return "";
    const who = String(m.actors || "").split("/").find(n => n.includes(kw));
    if (who) return `<span class="hit">主演 ${esc(who)}</span>`;
    const dir = String(m.director || "").split("/").find(n => n.includes(kw));
    if (dir) return `<span class="hit">导演 ${esc(dir)}</span>`;
    return "";
  }

  function drawList() {
    if (state.onlyFav) return drawFavList();
    if (!state.items.length) {
      $list.innerHTML = `<div class="mv-empty">没有符合条件的影片<br><span style="color:var(--text-faint)">换个片名、演员，或者把筛选放宽一点</span></div>`;
      return;
    }
    $list.innerHTML = state.items.map((m, i) => `
      <div class="mv-item${i === state.idx ? " on" : ""}" data-i="${i}">
        <div class="nm">${esc(m.name)}</div>
        <div class="bx">${fmtBox(m.box)}${
          m.batches > 1 ? `<s>含重映 ${fmtBox(m.reBox)}${m.batches > 2 ? `（${m.batches - 1} 次）` : ""}</s>` : ""
        }</div>
        <div class="acts">
          <b class="star${isFav(m.id) ? " on" : ""}" data-star="${i}" title="加入关注">★</b>
          <b class="plus${state.picked.some(p => Number(p.id) === Number(m.id)) ? " on" : ""}"
             data-plus="${i}" title="加入对比">${state.picked.some(p => Number(p.id) === Number(m.id)) ? "✓" : "＋"}</b>
        </div>
        <div class="sub">
          <span>${m.releaseYear || m.year} 上映</span>
          <span>${esc(m.period || "未知")}</span>
          <em>${esc(m.genre || "")}</em>
          <span>${m.rate === null ? "暂无评分" : m.rate.toFixed(1) + " 分"}</span>
          ${hitNote(m, state.kw)}
        </div>
      </div>`).join("");
  }

  /** 我的关注：不查后端，直接渲染 localStorage 里的清单 */
  function drawFavList() {
    const list = favs();
    $dock.innerHTML = "";          // 关注列表里没有对比勾选，工具条收起来
    $count.innerHTML = list.length
      ? `关注 <b>${list.length}</b> 部`
      : `还没有关注任何影片 —— 在结果行上点 ★ 就能收进来`;
    if (!list.length) {
      $list.innerHTML = `<div class="mv-empty">关注清单是空的<br><span style="color:var(--text-faint)">点结果行右侧的 ★ 收藏，刷新页面也不会丢</span></div>`;
      return;
    }
    $list.innerHTML = list.map((m, i) => `
      <div class="mv-item fav${state.cur && Number(state.cur.id) === Number(m.id) ? " on" : ""}" data-fav="${i}">
        <div class="nm">${esc(m.name)}</div>
        <div class="bx">${fmtBox(m.box)}</div>
        <div class="acts">
          <b class="star on" data-unstar="${i}" title="取消关注">★</b>
        </div>
        <div class="sub">
          <span>${m.year || "—"} 上映</span>
          <span>${m.rate === null || m.rate === undefined ? "暂无评分" : Number(m.rate).toFixed(1) + " 分"}</span>
        </div>
      </div>`).join("");
  }

  async function load() {
    // 页头的「明细」导出按钮读这个，导出的就是当前筛选条件下的那批片
    window.__ysQuery = { kw: state.kw, year: state.year, genre: state.genre, period: state.period };
    if (state.onlyFav) {
      drawFavList();
      return;
    }
    $count.textContent = "检索中…";
    try {
      const res = await searchMovies({
        kw: state.kw, year: state.year, genre: state.genre, period: state.period, limit: 30,
      });
      state.items = res.items || [];
      state.idx = -1;
      $count.innerHTML = `命中 <b>${res.total}</b> 部${res.total > state.items.length ? `（显示前 ${state.items.length}）` : ""}`;
      if (state.kw) pushHistory(state.kw);
      drawList();
      drawHist();
      if (state.items.length === 1) pick(0); // 只有一个结果就直接出详情
    } catch (e) {
      $count.textContent = "取数失败：" + e.message;
      $list.innerHTML = "";
    }
  }

  async function pick(i) {
    const m = state.items[i];
    if (!m) return;
    state.idx = i;
    drawList();
    state.cur = m;
    try {
      const d = await movieDetail(m.id);
      $right.innerHTML = renderDetail(d);
      $right.scrollTop = 0;
    } catch (e) {
      $right.innerHTML = `<div class="mv-ph">详情取数失败：${esc(e.message)}</div>`;
    }
  }

  $list.addEventListener("click", e => {
    const star = e.target.closest("[data-star]");
    if (star) {
      const m = state.items[Number(star.dataset.star)];
      if (m) star.classList.toggle("on", toggleFav(m));
      return;
    }
    const unstar = e.target.closest("[data-unstar]");
    if (unstar) {
      const f = favs()[Number(unstar.dataset.unstar)];
      if (f) dropFav(f.id);
      drawFavList();
      return;
    }
    const plus = e.target.closest("[data-plus]");
    if (plus) {
      togglePick(state.items[Number(plus.dataset.plus)]);
      return;
    }
    const fav = e.target.closest("[data-fav]");
    if (fav) {
      const f = favs()[Number(fav.dataset.fav)];
      if (f) openDetailById(f.id);
      return;
    }
    const it = e.target.closest(".mv-item");
    if (it) pick(Number(it.dataset.i));
  });

  /* ---- 对比篮：勾 2—4 部，开对比浮层 ---- */
  function togglePick(m) {
    if (!m) return;
    const i = state.picked.findIndex(p => Number(p.id) === Number(m.id));
    if (i >= 0) state.picked.splice(i, 1);
    else if (state.picked.length >= 4) {
      $count.innerHTML = `最多对比 4 部，先去掉一部再加`;
      return;
    } else state.picked.push(m);
    drawList();
    drawDock();
  }

  function drawDock() {
    const n = state.picked.length;
    if (!n) {
      $dock.innerHTML = `<span class="hint">点结果行右侧的 ＋ 加入对比台，最多 4 部</span>`;
      return;
    }
    $dock.innerHTML = `
      <span class="n">已选 <b>${n}</b> 部</span>
      <div class="picks">${state.picked
        .map((p, i) => `<i data-drop="${i}">${esc(p.name)}<s>×</s></i>`).join("")}</div>
      <button class="go" data-act="compare" ${n < 2 ? "disabled title='至少选 2 部'" : ""}>开始对比</button>`;
  }

  $dock.addEventListener("click", e => {
    const drop = e.target.closest("[data-drop]");
    if (drop) {
      state.picked.splice(Number(drop.dataset.drop), 1);
      drawList();
      drawDock();
      return;
    }
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "compare") openCompare(state.picked, movieDetail);
  });

  /* ---- 检索历史：只在输入框为空时露出来，点了回填 ---- */
  function drawHist() {
    const h = history();
    if (!h.length || $kw.value.trim() || state.onlyFav) {
      $hist.innerHTML = "";
      return;
    }
    $hist.innerHTML = `<span class="lb">最近搜过</span>`
      + h.map((k, i) => `<i data-his="${i}">${esc(k)}</i>`).join("")
      + `<b data-act="clrHis">清空</b>`;
  }

  $hist.addEventListener("click", e => {
    const clr = e.target.closest('[data-act="clrHis"]');
    if (clr) {
      clearHistory();
      drawHist();
      return;
    }
    const k = e.target.closest("[data-his]");
    if (!k) return;
    const v = history()[Number(k.dataset.his)];
    $kw.value = v;
    state.kw = v;
    $hist.innerHTML = "";
    load();
  });

  /** 从关注清单点进来：没有列表上下文，直接按 id 取详情 */
  async function openDetailById(id) {
    state.cur = { id };
    try {
      const d = await movieDetail(id);
      $right.innerHTML = renderDetail(d);
      $right.scrollTop = 0;
      if (d && !d.error) state.cur = { ...d, id: d.id, name: d.name, year: d.year, box: d.box, rate: d.rate };
    } catch (e) {
      $right.innerHTML = `<div class="mv-ph">详情取数失败：${esc(e.message)}</div>`;
    }
  }

  $right.addEventListener("click", e => {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "close") close();
    if (b.dataset.act === "locate" && state.cur) {
      onLocate(state.cur);
      close();
    }
  });  // ---- 输入与键盘 ----
  $kw.addEventListener("input", () => {
    state.kw = $kw.value.trim();
    clearTimeout(timer);
    timer = setTimeout(load, 220);
  });

  $kw.addEventListener("keydown", e => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!state.items.length) return;
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      const next = Math.max(0, Math.min(state.items.length - 1, (state.idx < 0 ? -1 : state.idx) + step));
      pick(next);
    }
    if (e.key === "Enter") {
      e.preventDefault();
      pick(state.idx < 0 ? 0 : state.idx);
    }
  });

  document.addEventListener("keydown", e => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || "");
    if ((e.key === "/" && !typing) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      open();
    }
    if (e.key === "Escape" && mask.classList.contains("on")) close();
  });

  mask.addEventListener("click", e => {
    if (e.target === mask) close();
  });

  // ---- 开关 ----
  async function open() {
    mask.classList.add("on");
    $kw.focus();
    $kw.select();
    if (!filterData) {
      try {
        filterData = await movieFilters();
        drawFilters();
      } catch (e) {
        $count.textContent = "候选值取数失败：" + e.message;
        return;
      }
    }
    drawHist();
    drawDock();
    if (!state.items.length && !state.onlyFav) load();
    if (state.onlyFav) drawFavList();
  }

  function close() {
    mask.classList.remove("on");
    $kw.blur();
  }

  /* ---- 我的关注：输入框右侧那颗星 ---- */
  const $favBtn = mask.querySelector("#mvFavBtn");
  function syncFavBtn() {
    const n = favs().length;
    $favBtn.classList.toggle("on", state.onlyFav);
    $favBtn.innerHTML = `★<s>${n || ""}</s>`;
    $favBtn.title = state.onlyFav ? "回到检索结果" : `我的关注（${n}）`;
  }

  $favBtn.addEventListener("click", () => {
    state.onlyFav = !state.onlyFav;
    syncFavBtn();
    if (state.onlyFav) {
      $kw.value = "";
      state.kw = "";
      $hist.innerHTML = "";
      drawFavList();
    } else {
      load();
    }
  });

  // 左侧栏那个搜索框：点一下就开浮层，不在侧栏里做下拉了
  const side = document.getElementById("q");
  if (side) {
    side.readOnly = true;
    side.placeholder = "搜影片 · 片名/演员/类型/年份/档期";
    side.addEventListener("click", open);
    side.addEventListener("focus", e => { e.target.blur(); open(); });
  }

  // 侧栏再挂一个小入口，鼠标用户不用猜
  const sideWrap = document.querySelector(".side-search");
  if (sideWrap) {
    const tip = document.createElement("div");
    tip.className = "sa-tip";
    tip.innerHTML = `<span>按 / 打开检索</span>`;
    sideWrap.appendChild(tip);
  }

  syncFavBtn();
  drawDock();

  return { open, close };
}
