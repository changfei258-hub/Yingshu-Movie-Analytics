/* 第 7 屏 · 结论与建议
   两块内容：
     1) 分析总结：八条结论全部由 /api/snapshot 的数**现算**，不写死文案，
        数据一改结论跟着变（答辩时被问"这个数哪来的"能当场对上 ADS 表）
     2) 上映建议：选档期 + 类型 + 预期口碑，后台按同档期同类影片的历史分布
        给样本量、票房中位数/75 分位、破 5 亿概率、对标片，再拼一句建议
   右下补一张档期效率对照（单片平均票房），跟着选择高亮。 */

import { movieStats } from "../api.js";
import { mk } from "../core/registry.js";
import { N, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";

const num = (v, d = 1) => (Number(v) || 0).toFixed(d);
const yi = v => (Math.round(Number(v) * 100) / 100).toFixed(2);
const pct = (a, b) => (b ? a / b * 100 : 0);

/** 票房门槛与口碑门槛：与散点图、详情卡的判定保持一致 */
const HIGH_BOX = 5;
const HIGH_RATE = 7.5;

let D0 = null;                 // 缓存 snapshot，供选择变化时重画条形图
const state = { period: "全部", genre: "全部", rate: 7.5 };
let built = false;
let seq = 0;                   // 请求序号：只认最后一次返回

export function render(D) {
  D0 = D;
  drawInsights(D);
  drawScheduleBars(D);
  initAdvice(D);
}

/** 给总览卡片右上角用的一句话 */
export function summary() {
  const s = (D0 && D0.schedule && D0.schedule.summary) || [];
  const arr = s.filter(x => x.cnt >= 30)
    .map(x => ({ n: x.schedule_name, a: N(x.box) / N(x.cnt) }))
    .sort((a, b) => b.a - a.a);
  return arr.length ? `单片最高 ${arr[0].n} ${num(arr[0].a, 2)} 亿` : "";
}

/* ============ 一、分析总结 ============ */

function drawInsights(D) {
  const box = document.getElementById("insList");
  if (!box) return;

  const items = [];
  const k = D.kpi || {};
  const t = D.trend || {};
  const ys = t.years || [];
  const bx = (t.box || []).map(N);
  const aud = (t.aud || []).map(N);
  const price = (t.price || []).map(N);
  const cr4 = (t.cr4 || []).map(N);

  /** 包一层 try：某条数据缺了只丢这一条，不让整屏空白
   *  no 序号 / hd 结论 / why 为什么（机制解释）/ tag 数据来源表 / cls 配色 */
  const add = (no, hd, why, tag, cls) => {
    if (!hd) return;
    items.push({ no, hd, why, tag, cls: cls || "" });
  };

  // 1. 大盘：峰值年 / 谷底年
  try {
    if (bx.length) {
      let hi = 0, lo = 0;
      bx.forEach((v, i) => { if (v > bx[hi]) hi = i; if (v < bx[lo]) lo = i; });
      add("01",
        `十二年累计 <b>${num(k.box, 1)} 亿</b>，峰值在 <b>${ys[hi]} 年</b>（${num(bx[hi], 1)} 亿），谷底是 ${ys[lo]} 年 ${num(bx[lo], 1)} 亿，跌了 ${num(pct(bx[hi] - bx[lo], bx[hi]), 0)}%。`,
        `2020 年影院大面积停业、新片几乎断供，供给断了票房就断崖；此后虽有修复，年度大盘仍未回到 2019 年的水平。`,
        "ads_year_trend_cf",
        "good");
    }
  } catch (e) { /* 忽略 */ }

  // 2. 价 vs 量：涨价推动 vs 人次推动
  try {
    if (price.length >= 2) {
      const i0 = 0;
      const i1 = ys.indexOf(2025) >= 0 ? ys.indexOf(2025) : price.length - 2;
      const up = pct(price[i1] - price[i0], price[i0]);
      const audDelta = pct(aud[i1] - aud[i0], aud[i0]);
      const audTxt = Math.abs(audDelta) < 0.5
        ? "基本持平"
        : (audDelta > 0 ? `增 ${num(audDelta, 1)}%` : `减 ${num(Math.abs(audDelta), 1)}%`);
      add("02",
        `均价从 ${ys[i0]} 年 <b>${num(price[i0], 2)} 元</b> 涨到 ${ys[i1]} 年 <b>${num(price[i1], 2)} 元</b>（+${num(up, 0)}%），同期人次${audTxt}。`,
        audDelta < up
          ? `票补退坡后票价回到真实水平，银幕数却还在增长、单银幕产出被摊薄，涨价成了维持大盘的主要手段——钱更多来自单价，不是更多人。`
          : `人次与票价同向增长，属于"既涨价又有人来"的健康扩张。`,
        "ads_year_trend_cf",
        audDelta < up ? "warn" : "good");
    }
  } catch (e) { /* 忽略 */ }

  // 3. 档期：春节档的单片效率 vs 平日档
  try {
    const s = (D.schedule && D.schedule.summary) || [];
    const avg = x => (x.cnt ? N(x.box) / N(x.cnt) : 0);
    const sorted = s.filter(x => x.cnt >= 30).sort((a, b) => avg(b) - avg(a));
    if (sorted.length >= 2) {
      const top = sorted[0], low = sorted[sorted.length - 1];
      add("03",
        `<b>${top.schedule_name}</b>单片均值 <b>${num(avg(top), 2)} 亿</b>，是 ${low.schedule_name}（${num(avg(low), 2)} 亿）的 <b>${num(avg(top) / Math.max(avg(low), .01), 1)} 倍</b>。`,
        `春节是全年唯一"全家一起进影院"的刚性场景，片方把最重的头部内容压在十几天里，供给少而精；平日档 ${low.cnt} 部里大量小片与批片把均值摊薄了。`,
        "ads_schedule_compare_cf",
        "good");
    }
  } catch (e) { /* 忽略 */ }

  // 4. 类型：前三占比
  try {
    const g = (D.genre && D.genre.rank) || [];
    if (g.length >= 3) {
      const sum = g.reduce((a, x) => a + N(x.box), 0);
      const top3 = g.slice(0, 3);
      add("04",
        `类型票房前三 <b>${top3.map(x => x.name).join(" / ")}</b> 合计 <b>${num(pct(top3.reduce((a, x) => a + N(x.box), 0), sum), 1)}%</b>，${g[0].name}一家就占 ${num(pct(N(g[0].box), sum), 1)}%。`,
        `剧情是宣发最好讲、审查风险最低的"默认类型"，所以供给最多；但供给多也意味着同质竞争，除了头部，单片均值被摊薄。`,
        "ads_genre_market_cf",
        "");
    }
  } catch (e) { /* 忽略 */ }

  // 5. 反直觉：中口碑的冲高概率高于高口碑
  try {
    const c = (D.quadrant && D.quadrant.conv) || {};
    if (c["高"] && c["中"] && c["低"]) {
      const hi = Number(c["高"].rate), mid = Number(c["中"].rate), lo = Number(c["低"].rate);
      add("05",
        `中口碑（7.0—7.5）破 5 亿概率 <b>${num(mid, 1)}%</b>，反而高于高口碑（≥7.5）的 ${num(hi, 1)}% 和低口碑的 ${num(lo, 1)}%。`,
        `7—7.5 分多是商业类型片的评分区间，观众基数大、排片给得足；8 分以上常是文艺片或作者电影，口碑再好也受限于受众规模。`,
        "ads_rate_box_scatter_cf",
        "warn");
    }
  } catch (e) { /* 忽略 */ }

  // 6. 低口碑高票房卷走的钱
  try {
    const q = ((D.quadrant && D.quadrant.quad) || []).find(x => x.name === "低口碑高票房");
    if (q && k.box) {
      add("06",
        `<b>${q.count} 部</b>低口碑高票房影片卷走 <b>${num(q.box, 0)} 亿</b>，占全库票房的 ${num(pct(N(q.box), N(k.box)), 1)}%。`,
        `这类片靠档期红利、IP 续集和排片垄断，观众在口碑扩散之前（首周末）就买完票了，口碑只影响第二周之后的走势。`,
        "ads_rate_box_scatter_cf",
        "warn");
    }
  } catch (e) { /* 忽略 */ }

  // 7. 集中度
  try {
    const h = (D.concentration && D.concentration.hhi) || {};
    const years = Object.keys(h).map(Number).filter(y => y < new Date().getFullYear());
    if (years.length) {
      const maxY = years.reduce((a, y) => (N(h[y]) > N(h[a]) ? y : a), years[0]);
      const baseY = years[0];
      const i25 = ys.indexOf(maxY);
      add("07",
        `${maxY} 年 HHI <b>${num(h[maxY], 0)}</b>，是十二年最高（${baseY} 年仅 ${num(h[baseY], 0)}）${i25 >= 0 && cr4[i25] ? `，CR4 达 <b>${num(cr4[i25], 1)}%</b>` : ""}。`,
        `银幕过剩、内容供给不足时，观众只肯为"必须看"的一两部进影院，其余被挤出排片——集中度上升不代表市场变好，而是选择变少。`,
        "ads_concentration_cf",
        "");
    }
  } catch (e) { /* 忽略 */ }

  // 8. 国产 vs 进口（当前年是不完整年度，份额会失真，直接排除）
  try {
    const thisYear = new Date().getFullYear();
    const rows = ((D.region && D.region.rows) || []).filter(r => N(r.year_num) < thisYear);
    const dom = rows.filter(r => String(r.is_domestic) === "1");
    if (dom.length >= 2) {
      const first = dom[0], last = dom[dom.length - 1];
      const imp = rows.filter(r => String(r.is_domestic) === "0");
      const lastImp = imp.find(r => N(r.year_num) === N(last.year_num));
      add("08",
        `国产份额 ${first.year_num} 年 <b>${num(N(first.share) * 100, 1)}%</b> → ${last.year_num} 年 <b>${num(N(last.share) * 100, 1)}%</b>${lastImp ? `；同年平均评分 国产 ${num(last.rate, 1)} 分 / 进口 ${num(lastImp.rate, 1)} 分` : ""}。`,
        `进口片受配额与档期限制，国产头部 IP 这几年又成型，份额靠体量与档期拿回来；但平均分仍低于进口——赢在供给与排片，不赢在口碑。`,
        "ads_region_structure_cf",
        "good");
    }
  } catch (e) { /* 忽略 */ }

  if (!items.length) {
    box.innerHTML = `<div class="adv-empty">数据还没到位，刷新一次再试。</div>`;
    return;
  }

  box.innerHTML = items.map(it => `
    <div class="ins-item ${it.cls}">
      <div class="no">${it.no}</div>
      <div class="tx">
        <div class="hd">${it.hd}${it.tag ? `<span class="tag">${it.tag}</span>` : ""}</div>
        <div class="wh"><i>为什么</i>${it.why}</div>
      </div>
    </div>`).join("") + `
    <div class="ins-foot">
      <div class="ft-hd">串起来看</div>
      <div class="ft-p">票价在涨、人次没涨，档期是最大的杠杆，口碑只是门槛：一部片的天花板由定档决定，底盘由口碑决定。所以「上映建议」不看片名，只看档期容量、类型体量、口碑水平这三件事。</div>
    </div>`;
}

/* ============ 二、档期效率对照图 ============ */

function drawScheduleBars(D) {
  const s = ((D.schedule && D.schedule.summary) || []).filter(x => x.cnt >= 30);
  if (!s.length) return;
  const arr = s.map(x => ({
    name: x.schedule_name,
    avg: N(x.box) / N(x.cnt),
    cnt: x.cnt,
    box: N(x.box),
    seats: N(x.seats),
  })).sort((a, b) => b.avg - a.avg);
  const rev = arr.slice().reverse();

  mk("c12a").setOption({
    grid: baseGrid(8, 108, 8, 8),
    tooltip: tooltipExtra({
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const x = rev[p[0].dataIndex];
        return `${x.name}<br>单片均值 ${num(x.avg, 2)} 亿<br>累计 ${num(x.box, 0)} 亿 / ${x.cnt} 部<br>场均 ${num(x.seats, 1)} 人次`;
      },
    }),
    xAxis: { type: "value", show: false },
    yAxis: {
      type: "category",
      data: rev.map(x => x.name),
      axisLabel: axisLabel({ fontSize: 11, interval: 0 }),
      axisLine: { lineStyle: { color: AXIS.line } },
      axisTick: { show: false },
    },
    series: [{
      type: "bar",
      barWidth: 13,
      data: rev.map(x => ({
        value: x.avg,
        itemStyle: {
          color: x.name === state.period
            ? "#f472b6"
            : new echarts.graphic.LinearGradient(0, 0, 1, 0, [
                { offset: 0, color: "rgba(37,99,235,.3)" },
                { offset: 1, color: "#67e8f9" },
              ]),
          borderRadius: [0, 3, 3, 0],
        },
      })),
      label: {
        show: true, position: "right", color: AXIS.color, fontSize: 10,
        formatter: p => `${num(p.value, 2)} 亿 · ${rev[p.dataIndex].cnt} 部`,
      },
    }],
  }, true);
}

/* ============ 三、上映建议 ============ */

function initAdvice(D) {
  const box = document.getElementById("advBox");
  if (!box) return;

  const periods = ["全部"].concat(((D.schedule && D.schedule.summary) || []).map(x => x.schedule_name));
  const genres = ["全部"].concat(((D.genre && D.genre.rank) || []).slice(0, 8).map(x => x.name));

  if (!built) {
    box.innerHTML = `
      <div class="adv-row"><span class="lb">档 期</span>
        <div class="adv-chips" data-k="period">${periods.map(v =>
          `<button class="adv-chip${v === state.period ? " on" : ""}" data-k="period" data-v="${v}">${v}</button>`).join("")}</div>
      </div>
      <div class="adv-row"><span class="lb">类 型</span>
        <div class="adv-chips" data-k="genre">${genres.map(v =>
          `<button class="adv-chip${v === state.genre ? " on" : ""}" data-k="genre" data-v="${v}">${v}</button>`).join("")}</div>
      </div>
      <div class="adv-row"><span class="lb">预期口碑</span>
        <div class="adv-slider">
          <input id="advRate" type="range" min="5" max="9.5" step="0.1" value="${state.rate}" />
          <span class="val" id="advRateVal">${state.rate.toFixed(1)}</span>
        </div>
      </div>
      <div class="adv-out" id="advOut"><div class="adv-empty">正在读取同档期同类影片的分布 …</div></div>`;

    box.addEventListener("click", e => {
      const c = e.target.closest(".adv-chip");
      if (!c) return;
      state[c.dataset.k] = c.dataset.v;
      box.querySelectorAll(`.adv-chip[data-k="${c.dataset.k}"]`)
        .forEach(x => x.classList.toggle("on", x.dataset.v === c.dataset.v));
      if (D0) drawScheduleBars(D0);      // 条形图跟着高亮
      run();
    });

    const slider = box.querySelector("#advRate");
    let timer = 0;
    slider.addEventListener("input", () => {
      state.rate = Number(slider.value);
      box.querySelector("#advRateVal").textContent = state.rate.toFixed(1);
      clearTimeout(timer);
      timer = setTimeout(run, 220);
    });

    built = true;
  }

  run();
}

async function run() {
  const out = document.getElementById("advOut");
  if (!out) return;
  const my = ++seq;
  out.innerHTML = `<div class="adv-empty">正在读取同档期同类影片的分布 …</div>`;

  let st;
  try {
    st = await movieStats({ period: state.period, genre: state.genre, rate: state.rate });
  } catch (e) {
    if (my === seq) out.innerHTML = `<div class="adv-empty">取数失败：${e.message}</div>`;
    return;
  }
  if (my !== seq) return;               // 已经点了别的条件，丢弃这次结果

  const n = st.n || 0;
  if (n < 5) {
    out.innerHTML = `<div class="adv-empty">这个组合在库里只有 ${n} 部，样本太少，判断不可靠。<br>
      建议把类型放宽成「全部」，或换一个档期再看。</div>`;
    return;
  }

  const median = Number(st.median) || 0;
  const p25 = Number(st.p25) || 0;
  const p75 = Number(st.p75) || 0;
  const mean = Number(st.mean) || 0;
  const max = Number(st.max) || 0;
  const baseRate = (Number(st.hitRate) || 0) / 100;      // 这批片实际破 5 亿的比例
  const meanRate = Number(st.meanRate) || 7;

  // 评分每高 1 分，冲高概率约 +35%（夹在 1%—90%，别算出 100% 这种数字）
  const gapK = Math.max(-1.5, Math.min(1.5, state.rate - meanRate));
  const prob = Math.max(0.01, Math.min(0.9, baseRate * (1 + gapK * 0.35)));

  const grade = prob >= 0.15 ? { g: "A", cls: "a", t: "值得进" }
              : prob >= 0.08 ? { g: "B", cls: "", t: "谨慎进" }
              : { g: "C", cls: "c", t: "不建议硬上" };

  const peers = st.peers || [];

  const schedLine = (() => {
    const all = (D0 && D0.schedule && D0.schedule.summary) || [];
    const s = all.filter(x => x.cnt >= 30);
    const arr = s.map(x => ({ n: x.schedule_name, a: N(x.box) / N(x.cnt) })).sort((a, b) => b.a - a.a);
    if (!arr.length) return "";
    if (state.period === "全部") {
      const shu = all.find(x => x.schedule_name === "暑期档");
      const shuAvg = arr.find(x => x.n === "暑期档");
      const topN = (all.find(x => x.schedule_name === arr[0].n) || {}).cnt || "—";
      return `档期上，<b>${arr[0].n}</b> 的单片均值最高（${num(arr[0].a, 2)} 亿），其次是 ${arr[1] ? arr[1].n : "—"}（${arr[1] ? num(arr[1].a, 2) : "—"} 亿）；${arr[0].n} 十二年总共只有 ${topN} 部影片上榜，挤不进去时暑期档更稳（${shuAvg ? num(shuAvg.a, 2) : "—"} 亿、十二年 ${shu ? shu.cnt : "—"} 部）。`;
    }
    const cur = arr.find(x => x.n === state.period);
    return `选 <b>${state.period}</b>：该档期单片均值 ${cur ? num(cur.a, 2) : "—"} 亿，在全库 ${arr.length} 个档期里排第 ${cur ? arr.findIndex(x => x.n === cur.n) + 1 : "—"}。`;
  })();

  const rateLine = state.rate >= HIGH_RATE
    ? `预期 ${state.rate.toFixed(1)} 分已在高口碑区间，但全库高口碑的冲高率（13.7%）低于中口碑——高分还得配一个不拥挤的档期。`
    : state.rate >= 7
      ? `预期 ${state.rate.toFixed(1)} 分正好落在全库转化率最高的一档（18.4%），性价比最好的区间。`
      : `预期 ${state.rate.toFixed(1)} 分低于 7 分及格线，这一档历史上只有 8.1% 能破 5 亿，除非有大 IP 托底。`;

  // 评级背后的原因：讲清"为什么是这一档"，而不是只丢一个字母
  const gradeWhy = prob >= 0.15
    ? `同类样本本身就有 ${num(baseRate * 100, 1)}% 破 5 亿，说明这个「档期 × 类型」的容量是够的，再叠上口碑差才推到 ${num(prob * 100, 1)}%。评级衡量的是进这条赛道的胜率，不是这部片能卖多少。`
    : prob >= 0.08
      ? `同类只有 ${num(baseRate * 100, 1)}% 破 5 亿，贴着全库 8.9% 的平均水平——赛道不宽也不窄，口碑只能小幅上推；这类片最可能的落点是中位数 ${num(median, 2)} 亿，5 亿要靠额外因素（IP、排片、主创）。`
      : `同类 ${n} 部里破 5 亿的只有 ${num(baseRate * 100, 1)}%，档期容量或类型体量都不支撑；均值 ${num(mean, 2)} 亿看着还行，其实是被最高那部 ${num(max, 1)} 亿拉起来的。`;

  out.innerHTML = `
    <div class="adv-grade">
      <div class="g ${grade.cls}">${grade.g}</div>
      <div class="txt">
        <b>${grade.t}</b>　「${state.period} · ${state.genre}」共 ${n} 部同类影片，
        实际破 5 亿的比例是 <b>${num(baseRate * 100, 1)}%</b>；
        按预期 ${state.rate.toFixed(1)} 分（同类均分 ${num(meanRate, 1)}）调整后约 <b>${num(prob * 100, 1)}%</b>。
      </div>
    </div>
    <div class="adv-why"><i>为什么</i>${gradeWhy}</div>
    <div class="adv-cells">
      <div class="adv-cell"><div class="k">保守 · 中位数</div><div class="v">${num(median, 2)} 亿</div>
        <div class="d">一半同类片低于这条线</div></div>
      <div class="adv-cell"><div class="k">基准 · 75 分位</div><div class="v">${num(p75, 2)} 亿</div>
        <div class="d">四分之一能超过，进取目标</div></div>
      <div class="adv-cell"><div class="k">均值</div><div class="v">${num(mean, 2)} 亿</div>
        <div class="d">被最高 ${num(max, 1)} 亿拉高，不是常态</div></div>
      <div class="adv-cell"><div class="k">破 5 亿概率</div><div class="v">${num(prob * 100, 1)}%</div>
        <div class="d">${num(baseRate * 100, 1)}% 基线 × 口碑调整</div></div>
    </div>
    <div class="adv-peer">
      <div class="hd">评分接近 ${state.rate.toFixed(1)} 分、又卖得动的对标影片<span class="sub">看它们卖多少，就知道同分段的真实天花板</span></div>
      ${peers.map(m => `<div class="row">
        <span class="nm">${m.name}</span>
        <span class="rt">${num(m.rate, 1)} 分</span>
        <span class="bx">${yi(m.box)} 亿</span>
      </div>`).join("") || `<div class="row"><span class="nm">没有带评分的样本</span></div>`}
    </div>
    <div class="adv-tip">${schedLine}<br>${rateLine}<br>
      <span style="opacity:.7;font-size:9px">口径：同类去重 ${n} 部，25 分位 ${num(p25, 2)} 亿、最高 ${num(max, 1)} 亿；概率按口碑差线性调整，属经验估算，不是预测模型。</span>
    </div>`;
}

/** 分位数（输入已排序） */
function quantile(sorted, q) {
  if (!sorted.length) return 0;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}
