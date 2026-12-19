/* P3 档期：逐年档期票房占比（百分比堆叠） + 档期效率气泡
   注：曾试过把左边这张换成 ECharts GL 的 bar3D（12 年 × 6 档期 = 66 根柱），
   在 310px 高的面板里柱子互相遮挡、档期轴标签叠成一团，读不出信息，已回退。
   3D 挪去 c2a 的「票价 × 片数 × 票房」那一张（只有 12 个点，密度合适）。 */

import { N, PALETTE, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra, fullYears } from "../utils.js";
import { mk } from "../core/registry.js";

export function render(D) {
  // 当年未完结，占比会被扭曲，只画完整年度
  const years = fullYears(D.trend.years);
  const names = D.schedule.summary.map(x => x.schedule_name);

  // ---- 1. 百分比堆叠：每年各档期占比 ----
  // share 是长表（年 × 档期），先转成 {档期: {年: 百分比}} 方便按系列取数
  const shareMap = {};
  D.schedule.share.forEach(r => {
    shareMap[r.schedule_name] = shareMap[r.schedule_name] || {};
    shareMap[r.schedule_name][r.year_num] = N(r.pct);
  });

  const series = names.map((n, i) => ({
    name: n,
    type: "bar",
    stack: "total",
    barWidth: 26,
    emphasis: { focus: "series" },
    itemStyle: {
      color: PALETTE[i % PALETTE.length],
      borderColor: "rgba(4,7,15,.6)",
      borderWidth: 1,
    },
    data: years.map(y => (shareMap[n] && shareMap[n][y]) || 0),
  }));

  mk("c3a").setOption({
    grid: baseGrid(60, 30, 46, 30),
    tooltip: tooltipExtra({
      trigger: "axis", axisPointer: { type: "shadow" }, valueFormatter: v => v + "%",
    }),
    legend: { top: 0, textStyle: { color: AXIS.color, fontSize: 11 } },
    xAxis: {
      type: "category", data: years, axisLabel: axisLabel(), axisTick: { show: false },
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "value", max: 100, axisLabel: axisLabel({ formatter: "{value}%" }), splitLine: splitLine(),
    },
    series,
  });

  // ---- 2. 档期效率：X 平均评分、Y 场均人次、大小 累计票房 ----
  const s = D.schedule.summary;
  mk("c3b").setOption({
    grid: baseGrid(70, 50, 40, 40),
    tooltip: tooltipExtra({
      formatter: p => `${p.data[3]}<br>平均评分 ${p.data[1]}<br>场均人次 ${p.data[2]}<br>累计票房 ${p.data[0]} 亿<br>影片 ${p.data[4]} 部`,
    }),
    xAxis: {
      type: "value", name: "平均评分", nameTextStyle: axisLabel({ fontSize: 11 }),
      min: 5, max: 7.5, axisLabel: axisLabel(), splitLine: splitLine(), scale: true,
    },
    yAxis: {
      type: "value", name: "场均人次", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(),
    },
    series: [{
      type: "scatter",
      data: s.map(x => [N(x.rate), N(x.seats), N(x.box), x.schedule_name, x.cnt]),
      symbolSize: d => Math.max(16, Math.min(58, Math.sqrt(d[2]) * 2.2)),
      itemStyle: { color: "rgba(96,165,250,.55)", borderColor: "#67e8f9", borderWidth: 1 },
      label: {
        show: true, formatter: p => p.data[3],
        color: "#dbeafe", fontSize: 12, position: "right", distance: 6,
      },
      // 六个档期挤在一起时自动隐藏互相压字的标签，鼠标移上去仍能看 tooltip
      labelLayout: { hideOverlap: true }
    }],
  });
}
