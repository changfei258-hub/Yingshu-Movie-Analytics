/* 组件：底部跑马灯（滚动播报名片与票房） */

/** @param {Object} D /api/snapshot 返回的整包数据 */
export function buildTicker(D) {
  const t = D.top.data;
  const years = ["2019", "2025", "2021"].filter(y => t[y]);

  const txt = years.map(y => t[y].slice(0, 3).map(m =>
    `<span>${y} · ${m.name} <b>${m.box}亿</b> · ${m.rate}分</span>`).join("")).join("");

  // 内容复制一份，保证滚动无缝衔接
  document.querySelector(".ticker").innerHTML = `<div>${txt}${txt}</div>`;
}
