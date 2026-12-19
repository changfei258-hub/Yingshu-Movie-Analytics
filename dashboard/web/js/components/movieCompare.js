/* 组件：影片对比台
   从检索浮层勾 2—4 部进来，横向摊开看差异。
   指标一样一行，谁的数值最好谁亮起来——比让人拿眼睛在两个数字之间来回扫要快。

   为什么单开一层而不是塞进详情卡：详情卡是「这一部片怎么样」，
   对比是「这几部片差在哪」，两个问题需要的版式完全不同。 */

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const box = v => {
  const y = Number(v) || 0;
  if (y >= 1) return y.toFixed(2) + " 亿";
  if (y >= 0.01) return y.toFixed(2) + " 亿";
  if (y > 0) return Math.round(y * 10000) + " 万";
  return "0";
};

const aud = v => {
  const n = Number(v) || 0;
  if (n >= 1e8) return (n / 1e8).toFixed(2) + " 亿";
  if (n >= 1e4) return Math.round(n / 1e4) + " 万";
  return String(Math.round(n));
};

/** 一行指标：name 行名，pick 取值，fmt 显示，best 决定谁高亮 */
const ROWS = [
  { name: "总票房", pick: d => d.box, fmt: box, best: "max" },
  { name: "首映批次", pick: d => d.mainBox, fmt: box, best: "max" },
  { name: "重映票房", pick: d => d.reBox, fmt: v => (Number(v) > 0 ? box(v) : "—"), best: "" },
  { name: "豆瓣评分", pick: d => d.rate, fmt: v => (v === null || v === undefined ? "未评分" : Number(v).toFixed(1) + " 分"), best: "max" },
  { name: "观影人次", pick: d => d.audience, fmt: aud, best: "max" },
  { name: "平均票价", pick: d => d.avgPrice, fmt: v => (v ? Number(v).toFixed(1) + " 元" : "—"), best: "" },
  { name: "年度排名", pick: d => d.rankInYear, fmt: v => (v ? "#" + v : "—"), best: "min" },
  { name: "同档期倍数", pick: d => d.vsPeer, fmt: v => (v ? Number(v).toFixed(2) + "×" : "—"), best: "max" },
];

const TEXT_ROWS = [
  { name: "上映日期", pick: d => (d.releaseDate ? String(d.releaseDate).slice(0, 10) : "—") },
  { name: "档期", pick: d => d.period || "—" },
  { name: "类型", pick: d => (d.genres && d.genres.length ? d.genres.join(" / ") : (d.genre || "—")) },
  { name: "导演", pick: d => ((d.directors || []).join(" / ") || "—") },
  { name: "主演", pick: d => ((d.cast || []).slice(0, 5).join(" / ") || "—") },
];

const COLORS = ["#24d3ff", "#ff5fa2", "#9ad64b", "#ffb454"];

export function openCompare(list, fetchDetail) {
  const old = document.getElementById("mvdMask");
  if (old) old.remove();

  const mask = document.createElement("div");
  mask.id = "mvdMask";
  mask.className = "mvd-mask";
  mask.innerHTML = `<div class="mvd-box"><div class="mvd-loading">正在汇总这几部片的数据…</div></div>`;
  document.getElementById("stage").appendChild(mask);

  const close = () => {
    mask.classList.remove("on");
    setTimeout(() => mask.remove(), 200);
  };
  mask.addEventListener("click", e => {
    if (e.target === mask || e.target.closest("[data-act='close']")) close();
  });
  document.addEventListener("keydown", function esc2(e) {
    if (e.key === "Escape" && document.getElementById("mvdMask")) {
      close();
      document.removeEventListener("keydown", esc2);
    }
  });
  requestAnimationFrame(() => mask.classList.add("on"));

  Promise.all(list.map(m => fetchDetail(m.id).catch(() => null))).then(ds => {
    const films = ds.filter(d => d && !d.error);
    if (films.length < 2) {
      mask.querySelector(".mvd-box").innerHTML =
        `<div class="mvd-loading">这 ${list.length} 部里只取到 ${films.length} 部详情，没法对比</div>`;
      return;
    }
    mask.querySelector(".mvd-box").innerHTML = render(films);
  });
}

function render(films) {
  // 票房最大值用来画相对长度条，最短给 6%，免得小片完全看不见
  const maxBox = Math.max(...films.map(f => Number(f.box) || 0), 0.0001);

  const head = films.map((f, i) => `
    <div class="mvd-col" style="--c:${COLORS[i % COLORS.length]}">
      <i class="dot"></i><b>${esc(f.name)}</b>
    </div>`).join("");

  const numRows = ROWS.map(r => {
    const vals = films.map(f => r.pick(f));
    let bestIdx = -1;
    if (r.best === "max") {
      const m = Math.max(...vals.map(v => Number(v) || -Infinity));
      bestIdx = vals.findIndex(v => Number(v) === m);
    } else if (r.best === "min") {
      const m = Math.min(...vals.map(v => (v ? Number(v) : Infinity)));
      bestIdx = vals.findIndex(v => Number(v) === m);
    }
    return `<div class="mvd-row">
      <div class="k">${r.name}</div>
      ${vals.map((v, i) => `<div class="v${i === bestIdx ? " best" : ""}">${r.fmt(v)}</div>`).join("")}
    </div>`;
  }).join("");

  const textRows = TEXT_ROWS.map(r => `
    <div class="mvd-row text">
      <div class="k">${r.name}</div>
      ${films.map(f => `<div class="v">${esc(r.pick(f))}</div>`).join("")}
    </div>`).join("");

  // 票房条形：一眼看出量级差
  const bars = films.map((f, i) => {
    const pct = Math.max(6, (Number(f.box) || 0) / maxBox * 100);
    return `<div class="mvd-bar">
      <span class="nm">${esc(f.name)}</span>
      <span class="track"><i style="width:${pct}%;background:${COLORS[i % COLORS.length]}"></i></span>
      <span class="val">${box(f.box)}</span>
    </div>`;
  }).join("");

  // 体检：谁票房高但评分低、谁性价比最好，一句话给结论，不让人自己算
  const concl = [];
  const byBox = [...films].sort((a, b) => Number(b.box) - Number(a.box));
  const byRate = [...films].filter(f => f.rate).sort((a, b) => Number(b.rate) - Number(a.rate));
  if (byBox[0]) concl.push(`票房最高的是《${byBox[0].name}》，${box(byBox[0].box)}`);
  if (byRate[0]) concl.push(`口碑最好是《${byRate[0].name}》，${Number(byRate[0].rate).toFixed(1)} 分`);
  if (byBox[0] && byRate[0] && byBox[0].name !== byRate[0].name) {
    concl.push(`两者不是同一部：票房冠军比口碑冠军高 ${(Number(byBox[0].box) / Math.max(Number(byRate[0].box), 0.01)).toFixed(1)} 倍票房`);
  }
  const gap = films.filter(f => f.rate).map(f => Number(f.rate));
  if (gap.length > 1) concl.push(`评分跨度 ${(Math.max(...gap) - Math.min(...gap)).toFixed(1)} 分`);

  return `
    <div class="mvd-head">
      <div class="t">影片对比台<span>${films.length} 部 · 数据来自 dim_movie_cf，票房为各榜次合计</span></div>
      <button class="mvd-x" data-act="close">关闭</button>
    </div>

    <div class="mvd-body">
      <div class="mvd-table" style="--n:${films.length}">
        <div class="mvd-row head"><div class="k">指标</div>${head}</div>
        ${bars ? `<div class="mvd-row bars"><div class="k">总票房</div><div class="v span">${bars}</div></div>` : ""}
        ${numRows}
        ${textRows}
      </div>

      <div class="mvd-side">
        <div class="mvd-concl">
          <b>一句话结论</b>
          ${concl.map(c => `<p>${esc(c)}</p>`).join("")}
        </div>
      </div>
    </div>`;
}
