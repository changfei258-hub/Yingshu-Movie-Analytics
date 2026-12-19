/* P4 类型结构：类型市场河流图（themeRiver） + 类型累计票房排行 */

import { N, PALETTE, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";
import { mk } from "../core/registry.js";

export function render(D) {
  const top = D.genre.top;

  // ---- 1. 河流图：每条 [日期, 票房, 类型]，日期统一取年中，避免跨年抖动 ----
  const river = [];
  D.genre.river.forEach(r => {
    const g = r.g;
    const y = String(r.year_num).slice(0, 4);
    if (top.indexOf(g) >= 0) river.push([y + "-06-01", N(r.box), g]);
  });
  river.sort((a, b) => (a[0] > b[0] ? 1 : a[0] < b[0] ? -1 : 0));

  mk("c4a").setOption({
    tooltip: tooltipExtra({ trigger: "axis", axisPointer: { type: "line" } }),
    legend: { top: 4, textStyle: { color: AXIS.color, fontSize: 11 } },
    singleAxis: {
      top: 50, bottom: 40, left: 60, right: 40,
      // themeRiver 必须用时间轴，用类目轴会画不出流形
      type: "time",
      axisLabel: {
        color: AXIS.color, fontSize: 11,
        formatter: v => String(new Date(v).getFullYear()),
      },
      axisLine: { lineStyle: { color: AXIS.line } },
      splitLine: { show: true, lineStyle: { color: "rgba(82,120,200,.1)" } },
    },
    series: [{
      type: "themeRiver",
      data: river,
      label: { show: false },
      itemStyle: { borderWidth: 0, opacity: .86 },
      emphasis: { itemStyle: { shadowBlur: 12, shadowColor: "rgba(0,0,0,.5)" } },
    }],
    color: PALETTE,
  });

  // ---- 2. 类型累计票房排行（取前 8，反转让最大在上） ----
  const rank = D.genre.rank.slice(0, 8).slice().reverse();
  mk("c4b").setOption({
    grid: baseGrid(80, 70, 10, 20),
    tooltip: tooltipExtra({ trigger: "axis", axisPointer: { type: "shadow" } }),
    xAxis: { type: "value", axisLabel: axisLabel({ formatter: "{value}亿" }), splitLine: splitLine() },
    yAxis: {
      type: "category", data: rank.map(r => r.name),
      axisLabel: axisLabel({ fontSize: 12 }), axisLine: { lineStyle: { color: AXIS.line } },
    },
    series: [{
      type: "bar", data: rank.map(r => r.box), barWidth: 12,
      itemStyle: {
        borderRadius: [0, 6, 6, 0],
        color: new echarts.graphic.LinearGradient(0, 0, 1, 0, [
          { offset: 0, color: "rgba(167,139,250,.25)" },
          { offset: 1, color: "#a78bfa" },
        ]),
      },
      label: {
        show: true, position: "right", color: "#9fb6e6", fontSize: 11,
        formatter: p => p.value + "亿",
      },
    }],
  });
}
