/* 组件：P10 屏右上角的年份切换按钮 */

/**
 * @param {Object} D        /api/snapshot 数据
 * @param {Function} onPick 选中某年后的回调，参数是年份字符串
 */
export function buildYearButtons(D, onPick) {
  const ys = D.top.years.slice(-6);        // 只放最近 6 年，避免挤爆标题行
  const box = document.getElementById("yearBtns");

  box.innerHTML = ys.map(y =>
    `<a style="cursor:pointer;font-size:11px;padding:1px 7px;border-radius:9px;
       border:1px solid var(--cta-line);color:var(--text-dim)" data-y="${y}">${y}</a>`).join("");

  box.onclick = e => {
    const y = e.target.dataset.y;
    if (!y) return;
    document.getElementById("topYearTag").textContent = y;
    highlight(y);
    if (typeof onPick === "function") onPick(y);
  };

  // 默认年份（标题里那个）先高亮，避免一进来看不出当前选中哪年
  highlight(document.getElementById("topYearTag").textContent);
}

/** 把某个年份按钮点亮 */
function highlight(year) {
  const box = document.getElementById("yearBtns");
  [...box.children].forEach(a => {
    const on = String(a.dataset.y) === String(year);
    a.style.background = on ? "rgba(36,211,255,.18)" : "transparent";
    a.style.color = on ? "var(--accent)" : "var(--text-dim)";
  });
}
