/* P2 票价与片数：票价×片数气泡（大小=票房） + 双轴轨迹 */

import { AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";
import { mk } from "../core/registry.js";

export function render(D) {
  const t = D.trend;

  // ---- 1. 气泡图：X 上映片数、Y 平均票价、大小 年度票房 ----
  // 注：试过改成 ECharts GL 的 3D 散点（票房做高度），但片数只在 283—304、票价只在
  // 34—41 之间，12 个球在 3D 视角下全叠在一起，反而不如平面气泡分得开，已回退。
  const pts = t.years.map((y, i) => [t.mcount[i], t.price[i], t.box[i], y]);
  mk("c2a").setOption({
    grid: baseGrid(70, 40, 40, 44),
    tooltip: tooltipExtra({
      formatter: p => `${p.data[3]} 年<br>上映 ${p.data[0]} 部<br>均价 ${p.data[1]} 元<br>票房 ${p.data[2]} 亿`,
    }),
    xAxis: {
      type: "value", name: "上映片数", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    yAxis: {
      type: "value", name: "平均票价（元）", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    series: [{
      type: "scatter", data: pts,
      symbolSize: d => Math.max(14, Math.sqrt(d[2]) * 3.2),
      itemStyle: {
        color: new echarts.graphic.RadialGradient(0.4, 0.3, 0.9, [
          { offset: 0, color: "rgba(103,232,249,.95)" },
          { offset: 1, color: "rgba(37,99,235,.35)" },
        ]),
        borderColor: "rgba(103,232,249,.8)", borderWidth: 1,
      },
      label: {
        show: true, position: "top", color: "#9fb6e6", fontSize: 11,
        formatter: p => p.data[3],
      },
    }],
  });

  // ---- 2. 均价（线）与片数（虚线），双轴 ----
  mk("c2b").setOption({
    grid: baseGrid(60, 70, 40, 34),
    tooltip: tooltipExtra({ trigger: "axis" }),
    legend: { data: ["平均票价", "上映片数"], top: 0, textStyle: { color: AXIS.color } },
    xAxis: {
      type: "category", data: t.years, axisLabel: axisLabel(), axisTick: { show: false },
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: [
      {
        type: "value", name: "元", nameTextStyle: axisLabel({ fontSize: 11 }),
        splitLine: splitLine(), axisLabel: axisLabel(), scale: true,
      },
      {
        type: "value", name: "部", nameTextStyle: axisLabel({ fontSize: 11 }),
        splitLine: { show: false }, axisLabel: axisLabel(), scale: true,
      },
    ],
    series: [
      {
        name: "平均票价", type: "line", smooth: true, data: t.price, symbolSize: 6,
        lineStyle: { width: 3, color: "#fbbf24" }, itemStyle: { color: "#fbbf24" },
        areaStyle: { color: "rgba(251,191,36,.12)" },
      },
      {
        name: "上映片数", type: "line", yAxisIndex: 1, smooth: true, data: t.mcount,
        symbolSize: 5, lineStyle: { width: 2, color: "#34d399", type: "dashed" },
        itemStyle: { color: "#34d399" },
      },
    ],
  });
}
