/* 日/夜主题：改 <html data-theme>、同步图表配色对象、记住用户选择 */

import { AXIS, PALETTE, PALETTE_DARK, PALETTE_LIGHT } from "../utils.js";

const KEY = "yingshu.theme";

const TOKENS = {
  dark: {
    axis: "#7f9dd0",
    line: "rgba(64,140,255,.26)",
    text: "#d8e7ff",
    faint: "#4f6b9c",
    tooltipBg: "rgba(8,20,44,.95)",
    tooltipLine: "rgba(36,211,255,.38)",
  },
  light: {
    axis: "#4d6b96",
    line: "rgba(40,110,210,.22)",
    text: "#12294d",
    faint: "#7d94b8",
    tooltipBg: "rgba(255,255,255,.98)",
    tooltipLine: "rgba(11,127,214,.35)",
  },
};

/** 当前主题名 */
export function current() {
  return document.documentElement.dataset.theme === "light" ? "light" : "dark";
}

/**
 * 应用主题
 * @param {"dark"|"light"} name
 */
export function apply(name) {
  const t = name === "light" ? "light" : "dark";
  document.documentElement.dataset.theme = t;

  // 图表里的配色是运行时读取的，就地改写 AXIS / PALETTE，图表重绘即生效
  Object.assign(AXIS, TOKENS[t]);
  const colors = t === "light" ? PALETTE_LIGHT : PALETTE_DARK;
  PALETTE.splice(0, PALETTE.length, ...colors);

  try { localStorage.setItem(KEY, t); } catch (e) { /* 隐身模式下忽略 */ }
  return t;
}

/** 在日/夜之间切换，返回切换后的主题名 */
export function toggle() {
  return apply(current() === "dark" ? "light" : "dark");
}

/** 启动时恢复上次选择（默认夜间） */
export function restore() {
  let saved = "dark";
  try { saved = localStorage.getItem(KEY) || "dark"; } catch (e) { /* ignore */ }
  return apply(saved);
}
