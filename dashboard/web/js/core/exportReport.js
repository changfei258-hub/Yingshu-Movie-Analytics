/* 打印/PDF 报告：把 7 屏的全部图表整理成一份 A4 版式的图文报告
   思路：逐屏切过去让 echarts 真正画出来，收集各图 canvas 的 PNG，
   再拼成一张独立的打印页（新窗口）→ 浏览器「另存为 PDF」就是课设附图。

   为什么不在原页面直接 window.print()：
   大屏是 1920×1080 的等比缩放舞台，直接打印会得到一堆被裁掉的黑底图。 */

import { show, currentIndex, PAGES } from "./stage.js";

const sleep = ms => new Promise(r => setTimeout(r, ms));

/** 收集一屏里的所有图：面板标题 + 图注 + canvas 图片 */
function grabScreen(sec) {
  const out = [];
  sec.querySelectorAll(".panel").forEach(p => {
    const t = p.querySelector(".p-title");
    const canvas = p.querySelector(".chart canvas");
    if (!canvas || !canvas.width) return;

    // 面板标题里：<b>主标题</b><span>副标题</span>
    const name = t ? (t.querySelector("b")?.textContent || "").trim() : "";
    const sub = t ? (t.querySelector("span")?.textContent || "").trim() : "";
    try {
      // echarts 画布是透明底，而大屏用的是浅色字；直接放进白底报告会看不清。
      // 先垫一层深色背景再导出，报告里就是一整块深色图卡
      const tmp = document.createElement("canvas");
      tmp.width = canvas.width;
      tmp.height = canvas.height;
      const g2 = tmp.getContext("2d");
      g2.fillStyle = "#0a1526";
      g2.fillRect(0, 0, tmp.width, tmp.height);
      g2.drawImage(canvas, 0, 0);
      out.push({ name, sub, img: tmp.toDataURL("image/png") });
    } catch (e) { /* 跨域画布忽略 */ }
  });
  return out;
}

/** 生成并打开报告窗口 */
export async function buildReport(D) {
  const from = currentIndex();
  const shots = [];

  for (let i = 1; i < PAGES.length; i++) {
    show(i);
    await sleep(260);                       // 等 echarts 动画到终态
    const sec = document.querySelectorAll(".screen")[i];
    if (sec) shots.push({ title: PAGES[i], figs: grabScreen(sec) });
  }
  show(from);

  const kpi = D && D.kpi ? D.kpi : {};
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  const stamp = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

  let n = 0;                                // 全局图号，连续编号
  const body = shots.map(s => {
    if (!s.figs.length) return "";
    return `<section class="ch">
      <h2>${s.title}</h2>
      ${s.figs.map(f => {
        n += 1;
        return `<figure>
          <img src="${f.img}" alt="${f.name}" />
          <figcaption>图 ${n}　${f.name}${f.sub ? "（" + f.sub + "）" : ""}</figcaption>
        </figure>`;
      }).join("")}
    </section>`;
  }).join("");

  const html = `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8" />
<title>映数 · 中国电影票房与口碑数据分析报告</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 0 0 20mm; font-family: "宋体", SimSun, serif; color: #111;
         font-size: 10.5pt; line-height: 1.6; background: #fff; }
  .cover { padding: 24mm 0 8mm; text-align: center; border-bottom: 2px solid #111; margin-bottom: 8mm; }
  .cover h1 { font-family: "黑体", SimHei, sans-serif; font-size: 22pt; margin: 0 0 6mm; letter-spacing: 2px; }
  .cover .sub { font-size: 12pt; color: #333; }
  .cover .meta { margin-top: 8mm; font-size: 9pt; color: #666; }
  .kpi { display: flex; justify-content: space-between; gap: 8mm; margin: 0 0 8mm;
         padding: 5mm 0; border-top: 1px solid #ccc; border-bottom: 1px solid #ccc; }
  .kpi div { flex: 1; text-align: center; }
  .kpi b { display: block; font-family: "黑体", SimHei, sans-serif; font-size: 15pt; }
  .kpi span { font-size: 9pt; color: #555; }
  h2 { font-family: "黑体", SimHei, sans-serif; font-size: 14pt; margin: 10mm 0 4mm;
       padding-left: 3mm; border-left: 4px solid #111; }
  figure { margin: 0 0 6mm; page-break-inside: avoid; }
  figure img { width: 100%; display: block; border: 1px solid #ddd; }
  figcaption { margin-top: 2mm; font-size: 9pt; color: #333; text-align: center; }
  .note { margin-top: 10mm; padding-top: 4mm; border-top: 1px solid #ccc; font-size: 9pt; color: #555; }
  .toolbar { position: fixed; right: 16px; bottom: 16px; }
  .toolbar button { font: inherit; font-size: 12px; padding: 8px 16px; cursor: pointer;
                    border: 1px solid #333; background: #fff; border-radius: 3px; }
  @media print { .toolbar { display: none; } }
</style></head>
<body>
  <div class="cover">
    <h1>中国电影票房与口碑数据分析报告</h1>
    <div class="sub">映数 · YINGSHU BI　数据仓库与可视化平台</div>
    <div class="meta">Hive 数仓 movie_dw_cf → MySQL movie_ads_cf（七张 ADS 表 + 影片明细）· 导出时间 ${stamp}</div>
  </div>

  <div class="kpi">
    <div><b>${kpi.box ?? "-"}</b><span>十二年总票房（亿元）</span></div>
    <div><b>${kpi.movies ?? "-"}</b><span>入仓影片（部）</span></div>
    <div><b>${kpi.cover_box ?? kpi.cover ?? "-"}%</b><span>评分覆盖·票房</span></div>
    <div><b>${kpi.avg_price ?? "-"}</b><span>年度平均票价（元）</span></div>
  </div>

  ${body}

  <div class="note">
    图注说明：票房为各年度榜批次合计，重映部分单列；类型取主类型，未知档期已剔除；
    高口碑门槛 7.5 分、高票房门槛 5 亿元；2026 年为不完整年度，趋势类图表已淡化处理。
    数据与口径详见《映数-数据仓库与可视化设计方案》。
  </div>

  <div class="toolbar"><button onclick="window.print()">打印 / 另存为 PDF</button></div>
</body></html>`;

  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open();
  w.document.write(html);
  w.document.close();
  return true;
}
