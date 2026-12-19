/* P6 分档结构：评分档 × 票房档 热力 + 各评分档平均票房 */

import { N, PALETTE, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";
import { mk } from "../core/registry.js";
import { current as themeName } from "../core/theme.js";

const RATING_BANDS = ["6分以下", "6-7分", "7-7.5分", "7.5-8分", "8分以上"];
const BOX_BANDS = ["亿元以下", "1-5亿", "5-10亿", "10-30亿", "30亿以上"];

export function render(D) {
  const light = themeName() === "light";
  // ---- 1. 二维热力：行=评分档，列=票房档 ----
  const cells = [];
  D.band.cells.forEach(r => {
    const i = RATING_BANDS.indexOf(r.rb);
    const j = BOX_BANDS.indexOf(r.bb);
    if (i >= 0 && j >= 0) cells.push([j, i, r.c]);
  });

  mk("c6a").setOption({
    grid: baseGrid(80, 30, 46, 60),
    tooltip: tooltipExtra({
      formatter: p => `${RATING_BANDS[p.data[1]]} · ${BOX_BANDS[p.data[0]]}<br><b>${p.data[2]}</b> 部`,
    }),
    xAxis: {
      type: "category", data: BOX_BANDS,
      axisLabel: axisLabel({ fontSize: 11, rotate: 18 }),
      splitArea: { show: true }, axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "category", data: RATING_BANDS,
      axisLabel: axisLabel({ fontSize: 11 }),
      splitArea: { show: true }, axisLine: { lineStyle: { color: AXIS.line } },
    },
    visualMap: {
      min: 0, max: 1400, orient: "horizontal", left: "center", bottom: 6,
      itemHeight: 90, textStyle: { color: AXIS.color, fontSize: 10 },
      inRange: {
        color: light
          ? ["#eaf2fd", "#b7d2f2", "#6ea3e0", "#1f5fb8"]
          : ["#0f1a33", "#1d4ed8", "#22d3ee", "#fbbf24"],
      },
    },
    series: [{
      type: "heatmap", data: cells,
      label: { show: true, color: light ? "#0f2b52" : "#eaf4ff", fontSize: 11 },
      itemStyle: { borderColor: light ? "rgba(255,255,255,.9)" : "rgba(4,7,15,.8)", borderWidth: 2 },
    }],
    color: PALETTE,
  });

  // ---- 2. 各评分档平均票房，标 5 亿高票房线 ----
  const avgMap = {};
  D.band.avg.forEach(r => { avgMap[r.rb] = { avg: N(r.avg_box), c: r.c }; });

  mk("c6b").setOption({
    grid: baseGrid(60, 40, 40, 60),
    tooltip: tooltipExtra({ trigger: "axis" }),
    xAxis: {
      type: "category", data: RATING_BANDS,
      axisLabel: axisLabel({ fontSize: 11, interval: 0, rotate: 18 }),
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "value", name: "平均票房（亿）", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(),
    },
    series: [{
      type: "line", smooth: true, symbolSize: 9,
      data: RATING_BANDS.map(r => (avgMap[r] ? avgMap[r].avg : 0)),
      lineStyle: { width: 3, color: "#34d399" }, itemStyle: { color: "#34d399" },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(52,211,153,.3)" },
          { offset: 1, color: "rgba(52,211,153,.02)" },
        ]),
      },
      label: {
        show: true, color: light ? "#0f2b52" : "#cfe6ff", fontSize: 11, position: "top",
        formatter: p => p.value.toFixed(2),
      },
      markLine: {
        silent: true, symbol: "none",
        data: [{ yAxis: 5 }],
        label: { formatter: "5 亿高票房线", color: "#ffd479", fontSize: 10 },
        lineStyle: { color: "rgba(255,212,121,.55)", type: "dashed" },
      },
    }],
  });
}
