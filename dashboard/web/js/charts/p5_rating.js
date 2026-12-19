/* P5 口碑兑现：六象限热力 + 各口碑档转化率 + 2306 部影片散点 */

import { PALETTE, AXIS, baseGrid, axisLabel, splitLine, tooltipExtra } from "../utils.js";
import { mk } from "../core/registry.js";
import { current as themeName } from "../core/theme.js";

const GROUPS = ["高口碑高票房", "中口碑高票房", "低口碑高票房",
                "高口碑低票房", "中口碑低票房", "低口碑低票房"];

export function render(D) {
  const light = themeName() === "light";
  const q = D.quadrant.quad;
  const conv = D.quadrant.conv;
  const get = n => (q.find(x => x.name === n) || { count: 0 }).count;

  // ---- 1. 六象限热力（紧凑版，不带色条） ----
  const xa = ["高口碑", "中口碑", "低口碑"];
  const ya = ["高票房", "低票房"];
  const cells = [
    [0, 0, get("高口碑高票房")], [1, 0, get("中口碑高票房")], [2, 0, get("低口碑高票房")],
    [0, 1, get("高口碑低票房")], [1, 1, get("中口碑低票房")], [2, 1, get("低口碑低票房")],
  ];

  mk("c5a").setOption({
    grid: baseGrid(76, 24, 20, 40),
    tooltip: tooltipExtra({
      formatter: p => `${xa[p.data[0]]} · ${ya[p.data[1]]}<br><b>${p.data[2]}</b> 部`,
    }),
    xAxis: {
      type: "category", data: xa, axisLabel: axisLabel({ fontSize: 12 }),
      splitArea: { show: true }, axisLine: { lineStyle: { color: AXIS.line } },
    },
    yAxis: {
      type: "category", data: ya, inverse: true, axisLabel: axisLabel({ fontSize: 12 }),
      splitArea: { show: true }, axisLine: { lineStyle: { color: AXIS.line } },
    },
    visualMap: {
      min: 0, max: 1400, show: false,
      inRange: {
        color: light
          ? ["#e8f1fd", "#8fb6e8", "#2f6fd0"]
          : ["#12224a", "#2563eb", "#67e8f9"],
      },
    },
    series: [{
      type: "heatmap", data: cells,
      label: { show: true, color: light ? "#0b2a52" : "#eaf4ff", fontSize: 15, fontWeight: 700 },
      itemStyle: { borderColor: light ? "rgba(255,255,255,.9)" : "rgba(4,7,15,.8)", borderWidth: 2 },
    }],
  });

  // ---- 2. 各口碑档冲高票房转化率（低 → 高 排序，视觉上从左到右递进） ----
  const order = ["低", "中", "高"];
  mk("c5b").setOption({
    grid: baseGrid(70, 70, 34, 24),
    tooltip: tooltipExtra({
      trigger: "axis", axisPointer: { type: "shadow" },
      formatter: p => {
        const k = order[p[0].dataIndex];
        return `${k}口碑档<br>影片 ${conv[k].total} 部<br>冲上高票房 ${conv[k].high} 部<br><b>转化率 ${conv[k].rate}%</b>`;
      },
    }),
    xAxis: {
      type: "value", max: 22, axisLabel: axisLabel({ formatter: "{value}%" }), splitLine: splitLine(),
    },
    yAxis: {
      type: "category", data: ["低口碑 <7", "中口碑 7—7.5", "高口碑 ≥7.5"],
      axisLabel: axisLabel({ fontSize: 12 }), axisLine: { lineStyle: { color: AXIS.line } },
    },
    series: [{
      type: "bar",
      data: order.map(k => conv[k].rate),
      barWidth: 26,
      itemStyle: {
        borderRadius: [0, 8, 8, 0],
        color: p => ["#f472b6", "#fbbf24", "#67e8f9"][p.dataIndex],
      },
      label: {
        show: true, position: "right", color: "#eaf4ff", fontSize: 13,
        formatter: p => p.value + "%",
      },
      markLine: {
        silent: true, symbol: "none",
        data: [{ xAxis: 13.7 }],
        label: { formatter: "高口碑基准", color: "#9fb6e6", fontSize: 10 },
        lineStyle: { color: "rgba(103,232,249,.35)", type: "dashed" },
      },
    }],
  });

  // ---- 3. 全量散点：X 评分、Y 票房（对数轴）、颜色按象限 ----
  // 票房跨 6 个数量级，必须用对数轴；票房为 0 的影片在对数轴上无法定位，先剔除
  // 同一部片的重映 / 跨年批次会重复出现（《长空之王》8.50 / 0.04 / 0.01 三个点），
  // 这些点画成更小更淡的灰点：数据不丢（2306 条仍在），但不干扰首映点的相关性判断
  const valid = D.pts.filter(p => p[1] > 0);
  const mainPts = valid.filter(p => p[5] !== 0);
  const rePts = valid.filter(p => p[5] === 0);
  const fmtBox = v => (v >= 1 ? v : Number(v.toFixed(3)));

  mk("c5c").setOption({
    grid: baseGrid(70, 34, 62, 40),
    tooltip: tooltipExtra({
      formatter: p => `${p.data[2]}<br>${p.data[3] ? p.data[3] + " 年" : "年份缺失"}<br>评分 ${p.data[0]}<br>票房 ${p.data[1]} 亿<br>${p.data[4]}${p.data[5] === 0 ? "<br><span style='opacity:.7'>（重映 / 跨年批次）</span>" : ""}`,
    }),
    legend: {
      // 只列六个象限：重映点画成背景纹理，不占图例位，否则 523px 宽放不下
      data: GROUPS,
      top: 4, left: 8, itemGap: 6, itemWidth: 9, itemHeight: 6,
      textStyle: { color: AXIS.color, fontSize: 9 },
    },
    xAxis: {
      type: "value", name: "评分", nameLocation: "middle", nameGap: 30,
      nameTextStyle: axisLabel({ fontSize: 11 }),
      min: 2, max: 10, axisLabel: axisLabel(), splitLine: splitLine(),
    },
    yAxis: {
      type: "log", logBase: 10, name: "票房（亿）", nameGap: 16,
      nameTextStyle: axisLabel({ fontSize: 11 }),
      min: 0.01, max: 200,
      axisLabel: axisLabel({ formatter: fmtBox }),
      splitLine: splitLine(), minorSplitLine: { show: false },
    },
    series: [
      ...GROUPS.map((g, i) => ({
        name: g,
        type: "scatter",
        large: true,              // 2000 多个点，开启大数据量模式
        largeThreshold: 400,
        symbolSize: 6,
        z: 3,
        data: mainPts.filter(p => p[4] === g),
        itemStyle: { color: PALETTE[i % PALETTE.length], opacity: .75 },
      })),
      {
        name: "重映批次",
        type: "scatter",
        large: true,
        largeThreshold: 400,
        symbolSize: 2,
        z: 1,
        silent: true,
        data: rePts,
        itemStyle: { color: light ? "#a9b6c9" : "#44536b", opacity: .28 },
      },
    ],
  });
}
