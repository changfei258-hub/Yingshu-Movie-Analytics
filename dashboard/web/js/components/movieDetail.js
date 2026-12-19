/* 组件：检索浮层右侧的影片详情卡
   只负责"拿到一个详情对象 → 渲染成 HTML"，取数在 movieFinder.js 里做 */

const nf = (v, s = 0) => (v === null || v === undefined || isNaN(v) ? "—" : Number(v).toFixed(s));

/** 票房接口给的是亿元、人次给的是人。不足 0.01 亿的跨年批次换成万元，别写成 0.00 亿 */
const boxCell = v => {
  const y = Number(v) || 0;
  if (y >= 0.01) return `${y.toFixed(2)}<s>亿</s>`;
  if (y > 0) return `${Math.round(y * 10000)}<s>万</s>`;
  return `0<s>元</s>`;
};

const audCell = v => {
  const n = Number(v) || 0;
  if (n >= 1e8) return `${(n / 1e8).toFixed(2)}<s>亿</s>`;
  if (n >= 1e4) return `${Math.round(n / 1e4)}<s>万人次</s>`;
  return `${Math.round(n)}<s>人</s>`;
};

const amtText = v => boxCell(v).replace(/<[^>]+>/g, "");
const esc = s => String(s === null || s === undefined ? "" : s)
  .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** 海报位没有图，用首字做一块"字样"，比空白好看 */
function monogram(name) {
  const ch = (name || "?").trim().charAt(0);
  return `<div class="mv-ph"><b>${ch}</b><span>选中左侧影片，这里出详细信息</span></div>`;
}

export function placeholder() {
  return monogram("");
}

/**
 * @param {Object} d /api/movies/{id} 的返回
 * @returns {string} HTML
 */
export function renderDetail(d) {
  if (!d || d.error) return `<div class="mv-ph">没有查到这部片的详情</div>`;

  const tags = [];
  // 一条片子只出一条记录，年份标上映年；首映上的是哪一年的榜单独标
  tags.push(`<span class="mv-tag">${d.releaseYear || d.year} 上映</span>`);
  if (d.releaseDate) {
    const rd = String(d.releaseDate).slice(0, 10);
    if (rd && rd !== "null" && rd !== "unknown") tags.push(`<span class="mv-tag">${rd}</span>`);
  }
  if (d.period && d.period !== "未知") tags.push(`<span class="mv-tag warm">${d.period}</span>`);
  (d.genres && d.genres.length ? d.genres : [d.genre]).forEach(g => {
    if (g && g !== "未知") tags.push(`<span class="mv-tag">${g}</span>`);
  });
  if (d.region && d.region !== "未知") {
    tags.push(`<span class="mv-tag ${d.domestic ? "pink" : ""}">${d.region}</span>`);
  }
  if (d.top10) tags.push(`<span class="mv-tag warm">年度 20 强</span>`);
  if (d.quadrant) tags.push(`<span class="mv-tag">${d.quadrant}</span>`);

  // 与同年同档期均值的对比：倍数超过 3 就按 3 撑满，避免条形跑出框
  const ratio = Number(d.vsPeer) || 0;
  const pct = Math.max(4, Math.min(100, (ratio / 3) * 100));
  const cmpLine = ratio >= 1
    ? `是同档期同年度平均票房的 <b>${nf(ratio, 2)}</b> 倍`
    : `只有同档期同年度平均票房的 <b>${nf(ratio, 2)}</b> 倍`;

  // 重映 / 跨年：列表里已经并进总票房，这里把它单独摊开，免得用户以为总数对不上
  const batchLine = d.batches > 1 && d.batchList && d.batchList.length
    ? `<div class="mv-batch"><b>上榜批次</b><span>${d.batchList
        .map(b => `${b.year} 年榜 ${nf(b.box, 2)} 亿${b.main ? "（首映）" : "（重映）"}`)
        .join("　·　")}</span></div>`
    : "";
  const reTag = d.batches > 1
    ? `<span class="mv-tag re">含重映 ${nf(d.reBox, 2)} 亿</span>`
    : "";
  tags.push(reTag);

  // 演职员：豆瓣数据集覆盖到 61% 的影片，没有的留一句"暂无"，不编
  const directors = (d.directors || []).join(" / ");
  const cast = (d.cast || []).join(" / ");
  const crew = (directors || cast)
    ? `${directors ? `<div class="mv-crew"><b>导演</b><span>${esc(directors)}</span></div>` : ""}
       ${cast ? `<div class="mv-crew"><b>主演</b><span>${esc(cast)}</span></div>` : ""}`
    : `<div class="mv-crew"><b>演职员</b><span class="dim">该片未匹配到豆瓣演职员信息</span></div>`;

  return `
    <div class="mv-name">${d.name}</div>
    <div class="mv-tags">${tags.join("")}</div>

    <div class="mv-grid">
      <div class="mv-cell">
        <div class="k">总票房</div>
        <div class="v hl">${boxCell(d.box)}</div>
      </div>
      <div class="mv-cell">
        <div class="k">豆瓣评分</div>
        <div class="v">${d.rate === null ? "—" : nf(d.rate, 1)}<s>分</s></div>
      </div>
      <div class="mv-cell">
        <div class="k">年度排名</div>
        <div class="v">${d.rankInYear ? "#" + d.rankInYear : "—"}</div>
      </div>
      <div class="mv-cell">
        <div class="k">观影人次</div>
        <div class="v">${audCell(d.audience)}</div>
      </div>
    </div>

    <div class="mv-cmp">
      <div class="t">在 ${d.year} 年 ${d.period === "未知" ? "（档期未知）" : d.period} 里的位置 —— ${cmpLine}</div>
      <div class="mv-bar">
        <span style="width:${pct}%"></span>
        <em>${amtText(d.mainBox || d.box)}</em>
      </div>
      <div class="s">该片在首映那年超过了 ${nf(d.beatPct, 1)}% 的影片 · 平均票价 ${nf(d.avgPrice, 1)} 元 ·
        评分档 ${d.ratingBand || "—"} · 票房档 ${d.boxBand || "—"}${d.batches > 1 ? ` · 对比条按首映那年的 ${nf(d.mainBox, 2)} 亿算，总票房 ${nf(d.box, 2)} 亿里含重映 ${nf(d.reBox, 2)} 亿` : ""}</div>
    </div>

    ${batchLine}

    ${crew}

    <div class="mv-act">
      <button class="mv-btn" data-act="locate">在年度榜单里定位</button>
      <button class="mv-btn ghost" data-act="close">关闭</button>
    </div>
  `;
}
