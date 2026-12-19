/* P7 国产进口：票房构成（堆叠面积） + 份额与口碑对比 */

import { N, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra, fullYears } from "../utils.js";
import { mk } from "../core/registry.js";

export function render(D) {
  const rows = D.region.rows;
  // 当年（如 2026）只有零散影片入库，份额会假摔，趋势类图统一只画完整年度
  const years = fullYears(D.trend.years);

  // 每年拆成国产 / 进口两条；字段是 Decimal 转来的字符串，统一用 N() 转数字
  const dom = [], imp = [], dshare = [], drate = [], irate = [];
  years.forEach(y => {
    const d = rows.find(r => String(r.year_num) === String(y) && String(r.is_domestic) === "1");
    const m = rows.find(r => String(r.year_num) === String(y) && String(r.is_domestic) === "0");
    dom.push(d ? N(d.box_yi) : 0);
    imp.push(m ? N(m.box_yi) : 0);
    dshare.push(d ? N(d.share) * 100 : 0);
    drate.push(d ? N(d.rate) : 0);
    irate.push(m ? N(m.rate) : 0);
  });

  // ---- 1. 堆叠面积：国产 + 进口 = 年度总票房 ----
  mk("c7a").setOption({
    grid: baseGrid(60, 30, 40, 30),
    tooltip: tooltipExtra({ trigger: "axis" }),
    legend: { data: ["国产片", "进口片"], top: 0, textStyle: { color: AXIS.color } },
    xAxis: {
      type: "category", data: years, axisLabel: axisLabel(), axisTick: { show: false },
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "value", name: "亿元", nameTextStyle: axisLabel({ fontSize: 11 }),
      axisLabel: axisLabel(), splitLine: splitLine(),
    },
    series: [
      {
        name: "国产片", type: "line", stack: "b", smooth: true, data: dom, symbolSize: 4,
        lineStyle: { width: 1, color: "#67e8f9" },
        areaStyle: { color: "rgba(103,232,249,.42)" }, itemStyle: { color: "#67e8f9" },
      },
      {
        name: "进口片", type: "line", stack: "b", smooth: true, data: imp, symbolSize: 4,
        lineStyle: { width: 1, color: "#a78bfa" },
        areaStyle: { color: "rgba(167,139,250,.42)" }, itemStyle: { color: "#a78bfa" },
      },
    ],
  });

  // ---- 2. 国产份额（柱） + 双方平均评分（双折线） ----
  mk("c7b").setOption({
    grid: baseGrid(60, 70, 40, 30),
    tooltip: tooltipExtra({ trigger: "axis" }),
    legend: {
      data: ["国产份额 %", "国产平均分", "进口平均分"], top: 0,
      textStyle: { color: AXIS.color, fontSize: 11 },
    },
    xAxis: {
      type: "category", data: years, axisLabel: axisLabel(), axisTick: { show: false },
      axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: [
      { type: "value", max: 100, axisLabel: axisLabel({ formatter: "{value}%" }), splitLine: splitLine() },
      { type: "value", min: 5, max: 8.5, axisLabel: axisLabel(), splitLine: { show: false } },
    ],
    series: [
      {
        name: "国产份额 %", type: "bar", data: dshare.map(v => +v.toFixed(1)), barWidth: 16,
        itemStyle: { color: "rgba(103,232,249,.35)", borderRadius: [4, 4, 0, 0] },
      },
      {
        name: "国产平均分", type: "line", yAxisIndex: 1, smooth: true, data: drate,
        symbolSize: 5, lineStyle: { width: 2.5, color: "#34d399" }, itemStyle: { color: "#34d399" },
      },
      {
        name: "进口平均分", type: "line", yAxisIndex: 1, smooth: true, data: irate,
        symbolSize: 5, lineStyle: { width: 2.5, color: "#f472b6", type: "dashed" },
        itemStyle: { color: "#f472b6" },
      },
    ],
  });
}
