/* P8 头部集中：洛伦兹累计曲线 + 赫芬达尔指数 HHI */

import { N, PALETTE, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra, fullYears } from "../utils.js";
import { mk } from "../core/registry.js";

export function render(D) {
  const L = D.concentration.lorenz;
  // 当年数据不完整，洛伦兹与 HHI 都会失真，只画完整年度
  const years = fullYears(Object.keys(L).sort());

  // ---- 1. 洛伦兹曲线：12 年叠在一张图，2019/2025 加粗突出 ----
  const series = years.map((y, i) => ({
    name: y,
    type: "line",
    smooth: true,
    symbol: "none",
    data: L[y],
    lineStyle: {
      width: (y === "2019" || y === "2025") ? 3 : 1.2,
      color: y === "2025" ? "#f472b6" : (y === "2019" ? "#fbbf24" : PALETTE[i % PALETTE.length]),
      opacity: (y === "2019" || y === "2025") ? 1 : .38,
    },
  }));

  mk("c8a").setOption({
    grid: baseGrid(66, 34, 44, 48),
    tooltip: tooltipExtra({ trigger: "axis", valueFormatter: v => v + "%" }),
    legend: { top: 0, textStyle: { color: AXIS.color, fontSize: 10 }, itemWidth: 10, itemHeight: 6 },
    xAxis: {
      type: "value", name: "影片累计占比 %", nameLocation: "middle", nameGap: 28,
      nameTextStyle: axisLabel({ fontSize: 11 }),
      max: 100, axisLabel: axisLabel(), splitLine: splitLine(),
    },
    yAxis: {
      type: "value", name: "票房累计占比 %", nameTextStyle: axisLabel({ fontSize: 11 }),
      max: 100, axisLabel: axisLabel(), splitLine: splitLine(),
    },
    series,
  });

  // ---- 2. HHI：越高说明票房越集中在少数影片 ----
  const hhi = D.concentration.hhi;
  mk("c8b").setOption({
    grid: baseGrid(64, 58, 40, 34),
    tooltip: tooltipExtra({ trigger: "axis" }),
    xAxis: {
      type: "category", data: years, axisLabel: axisLabel(), axisTick: { show: false },
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "value", name: "HHI", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(),
    },
    series: [{
      type: "line", smooth: true, data: years.map(y => N(hhi[y])), symbolSize: 7,
      lineStyle: { width: 3, color: "#fbbf24" }, itemStyle: { color: "#fbbf24" },
      areaStyle: {
        color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: "rgba(251,191,36,.35)" },
          { offset: 1, color: "rgba(251,191,36,.02)" },
        ]),
      },
      label: {
        show: true, color: "#cfe6ff", fontSize: 10, position: "top",
        formatter: p => Math.round(p.value),
      },
      markLine: {
        silent: true, symbol: "none",
        data: [{ yAxis: 1000 }],
        label: {
          formatter: "HHI 1000（高集中）", color: "#f472b6", fontSize: 10,
          position: "insideEndTop",
        },
        lineStyle: { color: "rgba(244,114,182,.5)", type: "dashed" },
      },
    }],
  });
}

