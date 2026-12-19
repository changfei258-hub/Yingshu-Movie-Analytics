/* 取数：整屏快照 + 影片检索 / 筛选候选值 / 单片详情 */

const fetchJSON = async (url) => {
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error("接口返回 " + res.status);
  return res.json();
};

/**
 * 拉取整屏数据（大屏本体只靠这一个接口）
 * @returns {Promise<Object>} { kpi, trend, schedule, genre, quadrant, band, region, concentration, top, pts }
 */
export function loadSnapshot() {
  return fetchJSON("/api/snapshot");
}

/** 单独拉某个接口，调试时用：await getJSON("/kpi") */
export function getJSON(path) {
  return fetchJSON("/api" + path);
}

/**
 * 影片检索：片名 / 年份 / 类型 / 档期 任意组合
 * @param {{kw?:string, year?:number, genre?:string, period?:string, sort?:string, limit?:number}} p
 */
export function searchMovies(p = {}) {
  const qs = new URLSearchParams();
  if (p.kw) qs.set("kw", p.kw);
  if (p.year) qs.set("year", p.year);
  if (p.genre && p.genre !== "全部") qs.set("genre", p.genre);
  if (p.period && p.period !== "全部") qs.set("period", p.period);
  qs.set("sort", p.sort || "box");
  qs.set("limit", p.limit || 20);
  return fetchJSON("/api/movies?" + qs.toString());
}

/** 年份 / 类型 / 档期 三个筛选的候选值 */
export function movieFilters() {
  return fetchJSON("/api/movies/filters");
}

/** 单片详情 */
export function movieDetail(id) {
  return fetchJSON("/api/movies/" + id);
}

/**
 * 上映建议用的分布统计：同档期 / 同类型样本的分位数与破 5 亿比例
 * 在库里对整个样本算，不受 /api/movies 的 limit 影响
 * @param {{period?:string, genre?:string, rate?:number}} p
 */
export function movieStats(p = {}) {
  const qs = new URLSearchParams();
  if (p.period && p.period !== "全部") qs.set("period", p.period);
  if (p.genre && p.genre !== "全部") qs.set("genre", p.genre);
  if (p.rate) qs.set("rate", p.rate);
  return fetchJSON("/api/movies/stats" + (qs.toString() ? "?" + qs.toString() : ""));
}
