/* 组件：首屏四张 KPI 卡（数字滚动动画） */

/** 数字从 0 滚到目标值，保留 dec 位小数 */
function countUp(el, target, dec) {
  const dur = 900;
  const start = performance.now();
  const from = 0;

  function frame(now) {
    const p = Math.min(1, (now - start) / dur);
    const eased = 1 - Math.pow(1 - p, 3);          // easeOutCubic
    const val = from + (target - from) * eased;
    el.textContent = dec > 0 ? val.toFixed(dec) : Math.round(val).toLocaleString("en-US");
    if (p < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/** @param {Object} D /api/snapshot 返回的整包数据 */
export function buildKPI(D) {
  const k = D.kpi;
  // 第三格用"票房口径"：按行数算会被上千部小片拉低，按票房算才反映图表里看得见的部分
  const cells = [
    ["十二年总票房", k.box, 1, "亿元", 92],
    ["入仓影片", k.movies, 0, "部", 78],
    ["评分覆盖 · 票房", k.cover_box ?? k.cover, 1, "%", 96],
    ["年度平均票价", k.avg_price, 2, "元", 46],
  ];

  const box = document.getElementById("kpiBox");
  box.innerHTML = cells.map(c =>
    `<div class="cell">
       <div class="k">${c[0]}</div>
       <div class="v"><em data-target="${c[1]}" data-dec="${c[2]}">0</em><i>${c[3]}</i></div>
       <div class="bar"><s style="width:${c[4]}%"></s></div>
     </div>`).join("");

  // 逐张滚动
  box.querySelectorAll(".v em").forEach(el => {
    countUp(el, parseFloat(el.dataset.target), parseInt(el.dataset.dec, 10));
  });
}
