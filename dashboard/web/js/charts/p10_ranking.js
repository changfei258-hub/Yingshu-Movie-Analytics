/* P10 年度榜单：TOP20 横向条形 + 榜单影片票房×评分散点
   支持年份切换：drawTop(year) 由 components/yearSwitch.js 调用 */

import { N, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";
import { mk } from "../core/registry.js";

let snapshot = null;   // 缓存整包数据，切年份时不用重新请求

/** 评分为空时显示"未开分"，不要显示 0（库里 rate 为 NULL 表示豆瓣没抓到评分） */
const rt = v => (v === null || v === undefined || Number(v) <= 0)
  ? "未开分"
  : Number(v).toFixed(1) + " 分";


export function render(D) {
  snapshot = D;
  const ys = D.top.years;
  // 默认展示倒数第二年（最后一年往往不完整）
  drawTop(ys[ys.length - 2] || ys[ys.length - 1]);
}

/**
 * 画某一年的榜单
 * @param {string|number} year
 */
export function drawTop(year) {
  if (!snapshot) return;
  const arr = snapshot.top.data[year] || [];
  const rev = arr.slice().reverse();          // 条形图从下往上画，反转后第 1 名在顶部

  // ---- 1. 横向条形：前 3 名用粉色区分 ----
  mk("c10a").setOption({
    grid: baseGrid(60, 90, 16, 20),
    tooltip: tooltipExtra({
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const m = rev[p[0].dataIndex];
        return `No.${m.rank} ${m.name}<br>票房 ${m.box} 亿<br>评分 ${rt(m.rate)}<br>${m.sched}`;
      },
    }),
    xAxis: { type: "value", axisLabel: axisLabel({ formatter: "{value}亿" }), splitLine: splitLine() },
    yAxis: {
      type: "category", data: rev.map(m => m.name),
      axisLabel: axisLabel({ fontSize: 10, interval: 0 }),
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    series: [{
      type: "bar",
      data: rev.map((m, i) => ({
        value: m.box,
        itemStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
            { offset: 0, color: "rgba(37,99,235,.35)" },
            { offset: 1, color: i >= rev.length - 3 ? "#f472b6" : "#67e8f9" },
          ]),
        },
      })),
      barWidth: 9,
      label: {
        show: true, position: "right", color: "#9fb6e6", fontSize: 10,
        formatter: p => p.value + "亿",
      },
    }],
  }, true);   // notMerge，切年份时整图重画

  // ---- 2. 散点：X 票房、Y 评分、大小按排名（越靠前越大） ----
  const rated = arr.filter(m => N(m.rate) > 0);       // 未开分的片上不了 Y 轴，单独计数说明
  mk("c10b").setOption({
    grid: baseGrid(66, 40, 30, 50),
    graphic: arr.length - rated.length ? [{
      type: "text", right: 10, bottom: 6, silent: true,
      style: {
        text: `已略过 ${arr.length - rated.length} 部未开分影片`,
        fill: "#6f8dbe", fontSize: 10,
      },
    }] : [],
    tooltip: tooltipExtra({
      formatter: p => `No.${p.data[2]} ${p.data[3]}<br>票房 ${p.data[0]} 亿<br>评分 ${rt(p.data[1])}`,
    }),
    xAxis: {
      type: "value", name: "票房（亿）", nameLocation: "middle", nameGap: 28,
      nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    yAxis: {
      type: "value", name: "评分", nameTextStyle: axisLabel({ fontSize: 11 }),
      min: 3, max: 10, axisLabel: axisLabel(), splitLine: splitLine(),
    },
    series: [{
      type: "scatter",
      data: rated.map(m => [N(m.box), N(m.rate), m.rank, m.name, m.sched]),
      symbolSize: d => Math.max(10, 34 - d[2]),
      itemStyle: {
        color: new echarts.graphic.RadialGradient(0.4, 0.3, 0.9, [
          { offset: 0, color: "rgba(251,191,36,.95)" },
          { offset: 1, color: "rgba(244,114,182,.35)" },
        ]),
        borderColor: "rgba(255,212,121,.7)", borderWidth: 1,
      },
      markLine: {
        silent: true, symbol: "none",
        data: [{ yAxis: 7 }],
        label: { formatter: "7 分", color: "#9fb6e6", fontSize: 10 },
        lineStyle: { color: "rgba(103,232,249,.35)", type: "dashed" },
      },
    }],
  }, true);
}
