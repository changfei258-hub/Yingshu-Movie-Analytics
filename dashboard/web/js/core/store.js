/* 本地偏好：关注清单 + 检索历史
   都存在 localStorage，不碰后端——这是个课设演示系统，不需要账号体系，
   但「我关注了哪几部、刚搜过什么」是使用感的来源，刷新页面不能丢。 */

const KEY_FAV = "ys.favs";
const KEY_HIS = "ys.history";
const HIS_MAX = 8;

const read = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return Array.isArray(v) ? v : d;
  } catch (e) {
    return d;
  }
};

const write = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 隐私模式写不进去，忽略 */ }
};

/** 关注清单，新的在前 */
export function favs() {
  return read(KEY_FAV, []);
}

export function isFav(id) {
  return favs().some(f => Number(f.id) === Number(id));
}

/**
 * 切换关注
 * @param {{id:number,name:string,box:number,rate:number|null,year:number}} m
 * @returns {boolean} 操作后是否处于关注状态
 */
export function toggleFav(m) {
  const list = favs();
  const i = list.findIndex(f => Number(f.id) === Number(m.id));
  if (i >= 0) {
    list.splice(i, 1);
    write(KEY_FAV, list);
    return false;
  }
  list.unshift({
    id: Number(m.id),
    name: m.name,
    box: m.box,
    rate: m.rate,
    year: m.releaseYear || m.year,
    at: Date.now(),
  });
  write(KEY_FAV, list.slice(0, 30));
  return true;
}

export function dropFav(id) {
  write(KEY_FAV, favs().filter(f => Number(f.id) !== Number(id)));
}

/** 检索关键词历史，去重、最新的在前 */
export function history() {
  return read(KEY_HIS, []);
}

export function pushHistory(kw) {
  const k = String(kw || "").trim();
  if (!k) return;
  const list = history().filter(x => x !== k);
  list.unshift(k);
  write(KEY_HIS, list.slice(0, HIS_MAX));
}

export function clearHistory() {
  write(KEY_HIS, []);
}
