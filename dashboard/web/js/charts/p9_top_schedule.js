/* P9 档期选择：年度 20 强的档期气泡 + 各档期票房箱线图 */

import { N, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";
import { mk } from "../core/registry.js";

export function render(D) {
  // 把 12 年的 TOP20 拍平成一张大表，再按档期分组
  const all = [];
  Object.values(D.top.data).forEach(arr => arr.forEach(m => all.push(m)));

  const names = D.schedule.summary.map(x => x.schedule_name);
  const groups = names.map(n => all.filter(m => m.sched === n)).filter(g => g.length);

  // ---- 1. 气泡：X 入榜影片数、Y 平均票房、大小 累计票房 ----
  const data = groups.map(g => {
    const sum = g.reduce((a, b) => a + N(b.box), 0);
    return [g.length, sum / g.length, sum, g[0].sched];
  });

  mk("c9a").setOption({
    grid: baseGrid(70, 60, 40, 44),
    tooltip: tooltipExtra({
      formatter: p => `${p.data[3]}<br>入榜影片 ${p.data[0]} 部<br>平均票房 ${p.data[1].toFixed(1)} 亿<br>累计票房 ${p.data[2].toFixed(0)} 亿`,
    }),
    xAxis: {
      type: "value", name: "入榜影片数", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    yAxis: {
      type: "value", name: "平均票房（亿）", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    series: [{
      type: "scatter", data,
      symbolSize: d => Math.max(26, Math.sqrt(d[2]) * 3),
      itemStyle: { color: "rgba(251,191,36,.6)", borderColor: "#ffd479", borderWidth: 1 },
      label: {
        show: true, formatter: p => p.data[3], color: "#eaf4ff", fontSize: 13, position: "inside",
      },
    }],
  });

  // ---- 2. 箱线图：五数概括手算（5%/25%/50%/75%/95%） ----
  const boxData = groups.map(g => {
    const v = g.map(m => N(m.box)).sort((a, b) => a - b);
    const q = p => v[Math.min(v.length - 1, Math.floor(p * (v.length - 1)))];
    return [q(0.05), q(0.25), q(0.5), q(0.75), q(0.95)];
  });

  mk("c9b").setOption({
    grid: baseGrid(70, 40, 40, 50),
    tooltip: tooltipExtra({ trigger: "item" }),
    xAxis: {
      type: "category", data: groups.map(g => g[0].sched),
      axisLabel: axisLabel({ fontSize: 11, rotate: 20 }),
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "value", name: "票房（亿）", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    series: [{
      type: "boxplot", data: boxData, boxWidth: [10, 30],
      itemStyle: { color: "rgba(103,232,249,.25)", borderColor: "#67e8f9", borderWidth: 1.5 },
      emphasis: { itemStyle: { color: "rgba(244,114,182,.35)", borderColor: "#f472b6" } },
    }],
  });
}
