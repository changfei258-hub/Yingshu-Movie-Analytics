/* 第 6 屏 · 数据运维
   回答一个答辩必问的问题：「这套数仓现在是活的吗、什么时候跑过、跑得干净吗」
   四块内容：
     1) Azkaban 最近 5 次执行（版本 / 状态 / 墙钟耗时 / 开始时间）
     2) 最新一次成功执行里各节点耗时（横向条形，含并行度换算）
     3) 8 张表的实时 count(1)（条长按 log 缩放，否则 12 行的表会被 3523 行压成一条线）
     4) 数据体检：记录数、唯一影片、有评分、有主演、总票房 + 两条口径一致性自检
   数据源：GET /api/ops/status（Spring Boot 实时查 movie_ads_cf + azkaban_cf） */

import { getJSON } from "../api.js";
import { mk } from "../core/registry.js";
import { AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";

const num = n => (n === null || n === undefined || n < 0 ? "—" : Number(n).toLocaleString("en-US"));

/** 403 → 6 分 43 秒；小于 1 分只给秒 */
function dur(s) {
  s = Math.round(s || 0);
  if (s <= 0) return "0 秒";
  const m = Math.floor(s / 60);
  return m ? `${m} 分 ${s % 60} 秒` : `${s} 秒`;
}

const TIP = { 50: "ok", 70: "bad", 60: "warn" };

export function render() {
  if (cache) { paintAll(cache); return; }
  load();
}

let cache = null;      // 整包状态缓存：总览截图和切回本屏都不必重新请求
let busy = false;

/** 启动时先拉一次，总览页的缩略卡才能截到真图（main.js 里 await） */
export async function prefetch() {
  try { cache = await getJSON("/ops/status"); } catch (e) { /* 后续 render 里再报错 */ }
  return cache;
}

async function load() {
  if (busy) return;
  busy = true;
  const runsBox = document.getElementById("opsRuns");
  if (runsBox && !runsBox.dataset.done) {
    runsBox.innerHTML = `<div class="ops-state">正在读取数仓状态 …</div>`;
  }

  let d;
  try {
    d = await getJSON("/ops/status");
  } catch (e) {
    busy = false;
    if (runsBox) {
      runsBox.innerHTML = `<div class="ops-state err">读取失败：${e.message}<br>
        请确认后端已启动，且 movieread 账号可读 azkaban_cf 的三张元数据表</div>`;
    }
    return;
  }
  busy = false;
  cache = d;
  paintAll(d);
}

function paintAll(d) {
  drawRuns(d);
  drawFlow(d);
  drawNodes(d);
  drawTables(d);
  drawChecks(d);
}

/** 给总览卡片右上角用的一句话 */
export function summary() {
  const r = cache && cache.runs && cache.runs[0];
  return r ? `exec ${r.exec} · ${r.statusName} · ${dur(r.secs)}` : "";
}

/* ---------- 1. 执行历史 ---------- */
function drawRuns(d) {
  const box = document.getElementById("opsRuns");
  if (!box) return;
  const runs = d.runs || [];
  if (!runs.length) { box.innerHTML = `<div class="ops-state">azkaban_cf.execution_flows 里还没有执行记录</div>`; return; }

  const max = Math.max(...runs.map(r => r.secs), 1);
  const lastOk = runs.find(r => r.status === 50);

  box.innerHTML = `
    <div class="ops-run head">
      <span>执行</span><span>版本</span><span>状态</span><span>墙钟耗时</span><span>开始</span>
    </div>
    ${runs.map(r => `
      <div class="ops-run">
        <span class="eid">#${r.exec}</span>
        <span class="ver">v${r.version}</span>
        <span class="st ${TIP[r.status] || "warn"}">${r.statusName}</span>
        <span class="du"><i style="width:${Math.max(4, Math.round(r.secs / max * 100))}%"></i>
          <b>${dur(r.secs)}</b></span>
        <span class="tm">${String(r.start || "").replace("T", " ").slice(5, 16)}</span>
      </div>`).join("")}
    <div class="ops-note">
      ${lastOk ? `最新成功 <b>#${lastOk.exec} · v${lastOk.version}</b>，${dur(lastOk.secs)} 跑完整条链路；
      v3（#33）在第 211 秒因 SQL 编码失败终止，是这套流程唯一一次红灯。` : "最近 5 次里没有成功记录。"}
    </div>`;
  box.dataset.done = "1";
}

/* ---------- 1.5 调度链路 ---------- */
function drawFlow(d) {
  const box = document.getElementById("opsFlow");
  if (!box) return;
  const sec = {};
  (d.nodes || []).forEach(n => { sec[n.job] = n.secs; });

  const LAYERS = [
    { name: "ODS", jobs: ["ods_movie_raw"] },
    { name: "DWD", jobs: ["dwd_movie_detail"] },
    { name: "DWS", jobs: ["dws_year_overview", "dws_year_schedule", "dws_year_genre", "dws_year_region", "dws_rate_box_band"] },
    { name: "ADS", jobs: ["ads_year_trend", "ads_schedule_compare", "ads_genre_market", "ads_rate_box_scatter",
                          "ads_region_structure", "ads_concentration", "ads_top_movie"] },
  ];

  box.innerHTML = LAYERS.map((L, i) => {
    const sum = L.jobs.reduce((s, j) => s + (sec[j] || 0), 0);
    return `
    <div class="ops-layer">
      <div class="lh"><b>${L.name}</b><span>${L.jobs.length} 节点</span>
        <span class="sum">${i ? "合计 " + sum + "s" : "贴源层"}</span></div>
      <div class="jobs">
        ${L.jobs.map(j => {
          const s = sec[j];
          const short = j.replace(/^ods_|^dwd_|^dws_|^ads_/, "");
          return `<i class="${s === undefined ? "muted" : ""}">${short}
            <b>${s === undefined ? "源表" : s + "s"}</b></i>`;
        }).join("")}
      </div>
    </div>`;
  }).join("");
}

/* ---------- 2. 节点耗时 ---------- */
function drawNodes(d) {
  const all = d.nodes || [];
  const nodes = all.filter(n => n.secs > 0);            // dws_done / final 是 0 秒的占位 job，不占条
  const rev = nodes.slice().reverse();                  // 条形图自下而上，倒序后最慢的在顶部
  const sum = nodes.reduce((s, n) => s + n.secs, 0);
  const latest = (d.runs || [])[0] || {};
  const wall = latest.secs || 0;

  const tag = document.getElementById("opsNodeTag");
  if (tag) {
    tag.textContent = `exec ${latest.exec || "-"} · ${nodes.length} 个有效节点累计 ${sum} 秒`
      + (wall ? ` / 墙钟 ${dur(wall)} · 并行度 ${(sum / wall).toFixed(2)}×` : "");
  }

  const slowest = nodes.length ? nodes[0].secs : 1;
  mk("c11a").setOption({
    grid: baseGrid(8, 112, 6, 6),
    tooltip: tooltipExtra({
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const n = rev[p[0].dataIndex];
        return `${n.job}<br>耗时 ${dur(n.secs)}<br>占全链路 ${(n.secs / sum * 100).toFixed(1)}%`;
      },
    }),
    xAxis: { type: "value", show: false, max: slowest * 1.12 },
    yAxis: {
      type: "category",
      data: rev.map(n => n.job),
      axisLabel: axisLabel({ fontSize: 10, interval: 0, fontFamily: "Consolas, monospace" }),
      axisLine: { lineStyle: { color: AXIS.line } },
      axisTick: { show: false },
    },
    series: [{
      type: "bar",
      barWidth: 9,
      data: rev.map(n => ({
        value: n.secs,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "rgba(37,99,235,.28)" },
            { offset: 1, color: n.secs >= 60 ? "#f472b6" : n.secs >= 40 ? "#67e8f9" : "#7a5cff" },
          ]),
          borderRadius: [0, 3, 3, 0],
        },
      })),
      label: {
        show: true, position: "right", color: AXIS.color, fontSize: 10,
        formatter: p => (p.value >= 60 ? `★ ${dur(p.value)}` : dur(p.value)),
      },
    }],
  }, true);
}

/* ---------- 3. 表行数 ---------- */
function drawTables(d) {
  const t = (d.tables || []).slice().sort((a, b) => b.rows - a.rows);
  const rev = t.slice().reverse();
  const max = Math.max(...t.map(x => x.rows), 1);
  const W = Math.log10(max + 1);

  mk("c11b").setOption({
    grid: baseGrid(8, 62, 6, 6),
    tooltip: tooltipExtra({
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const x = rev[p[0].dataIndex];
        return `${x.name}<br>${num(x.rows)} 行<br>相对体量 ${(x.rows / max * 100).toFixed(1)}%`;
      },
    }),
    xAxis: { type: "value", show: false, max: 100 },
    yAxis: {
      type: "category",
      data: rev.map(x => x.name.replace(/_cf$/, "")),
      axisLabel: axisLabel({ fontSize: 9, interval: 0, fontFamily: "Consolas, monospace" }),
      axisLine: { lineStyle: { color: AXIS.line } },
      axisTick: { show: false },
    },
    series: [{
      type: "bar",
      barWidth: 10,
      data: rev.map(x => ({
        value: Math.log10(x.rows + 1) / W * 100,       // 对数缩放，否则 12 行的表看不见
        itemStyle: {
          color: x.name === "dim_movie_cf" ? "#fbbf24"
               : x.name === "ads_rate_box_scatter_cf" ? "#ff5fa2" : "#24d3ff",
          borderRadius: [0, 3, 3, 0],
          opacity: .82,
        },
      })),
      label: {
        show: true, position: "right", color: AXIS.color, fontSize: 9,
        formatter: p => num(rev[p.dataIndex].rows),
      },
    }],
  }, true);
}

/* ---------- 4. 数据体检 ---------- */
function drawChecks(d) {
  const box = document.getElementById("opsChecks");
  if (!box) return;
  const c = d.counts || {};
  const rows = {};
  (d.tables || []).forEach(x => { rows[x.name] = x.rows; });

  const ratePct = c.movies ? (c.rated / c.movies * 100) : 0;
  const castPct = c.movies ? (c.withCast / c.movies * 100) : 0;

  const items = [
    { k: "榜单记录", v: num(c.movies), s: `${c.years} 个榜单年`, ok: true },
    { k: "唯一影片", v: num(c.ids), s: `${num(c.movies - c.ids)} 条为同片多榜次`, ok: true },
    {
      k: "有评分", v: num(c.rated),
      s: `票房覆盖 ${(c.ratedBoxPct ?? ratePct).toFixed(1)}% · 行数 ${ratePct.toFixed(1)}%`,
      ok: (c.ratedBoxPct ?? ratePct) > 90,
    },
    { k: "有主演", v: num(c.withCast), s: `覆盖率 ${castPct.toFixed(1)}%`, ok: castPct > 55 },
    { k: "总票房", v: c.totalYi + " 亿", s: "dim 全表求和", ok: true },
    {
      k: "口径自检",
      v: rows.ads_concentration_cf === c.movies ? "一致" : "偏差",
      s: `集中度表 ${num(rows.ads_concentration_cf)} 行 = 明细 ${num(c.movies)} 行`,
      ok: rows.ads_concentration_cf === c.movies,
    },
    {
      k: "散点口径",
      v: rows.ads_rate_box_scatter_cf === c.rated ? "一致" : "偏差",
      s: `散点表 ${num(rows.ads_rate_box_scatter_cf)} 行 = 有评分 ${num(c.rated)} 行`,
      ok: rows.ads_rate_box_scatter_cf === c.rated,
    },
    {
      k: "调度状态",
      v: (d.runs || [])[0]?.statusName || "—",
      s: `exec ${(d.runs || [])[0]?.exec ?? "-"} · ${dur((d.runs || [])[0]?.secs)}`,
      ok: (d.runs || [])[0]?.status === 50,
    },
  ];

  box.innerHTML = items.map(it => `
    <div class="ops-cell ${it.ok ? "" : "warn"}">
      <span class="k">${it.k}</span>
      <span class="v">${it.v}</span>
      <span class="s">${it.s}</span>
    </div>`).join("");
}
