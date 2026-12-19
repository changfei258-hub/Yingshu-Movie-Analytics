/* 公共工具：数值转换、主题色（随日/夜切换）、坐标轴与提示框样式
   所有图表模块都从这里 import，改一次全局生效 */

/** 安全转数字：null / undefined / 空串 → 0（MySQL 的 Decimal 过来是字符串） */
export const N = v => (v === null || v === undefined || v === "" ? 0 : Number(v));

/** 坐标轴配色：字段会被 theme.js 按当前主题改写，图表代码直接读 AXIS.color 即可 */
export const AXIS = {
  color: "#7f9dd0",
  line: "rgba(64,140,255,.26)",
  text: "#d8e7ff",
  faint: "#4f6b9c",
  tooltipBg: "rgba(8,20,44,.95)",
  tooltipLine: "rgba(36,211,255,.38)",
};

/** 主色板：夜间偏霓虹，日间换成同色系加深版（theme.js 会就地改写） */
export const PALETTE = ["#24d3ff", "#7a5cff", "#ff5fa2", "#fbbf24", "#34d399", "#4d9bff", "#f87171", "#c084fc"];

export const PALETTE_DARK = ["#24d3ff", "#7a5cff", "#ff5fa2", "#fbbf24", "#34d399", "#4d9bff", "#f87171", "#c084fc"];
export const PALETTE_LIGHT = ["#0b8fd6", "#6a45e0", "#e0367f", "#d98a00", "#0f9d6b", "#2563eb", "#dc2626", "#9333ea"];

/** 剔除「当年」这个不完整年度：今年数据只统计到当前日期，画进趋势里会被误读成暴跌 */
export function fullYears(years) {
  const cur = new Date().getFullYear();
  return years.filter(y => N(y) < cur);
}

/** 绘图区边距（左 右 上 下） */
export function baseGrid(l, r, t, b) {
  return { left: l, right: r, top: t, bottom: b, containLabel: true };
}

/** 轴文字样式 */
export function axisLabel(extra) {
  return Object.assign({ color: AXIS.color, fontSize: 12 }, extra || {});
}

/** 网格线样式 */
export function splitLine() {
  return { lineStyle: { color: AXIS.line, opacity: .7 } };
}

/** 提示框样式 */
export function tooltipExtra(extra) {
  return Object.assign({
    backgroundColor: AXIS.tooltipBg,
    borderColor: AXIS.tooltipLine,
    textStyle: { color: AXIS.text, fontSize: 12 },
  }, extra || {});
}
