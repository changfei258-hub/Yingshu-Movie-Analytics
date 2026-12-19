/* 图表实例注册表：创建、重算尺寸、销毁重建，以及"瞬时渲染"开关 */

export const charts = {};

/* 总览页截缩略图时需要图表立刻呈最终状态（不要动画），
   打开这个开关后，所有 setOption 都会自动加上 animation:false */
let instant = false;
export function setInstant(v) { instant = !!v; }

/**
 * 取（或首次创建）某个容器的 echarts 实例
 * @param {string} id 容器 DOM id，如 "c0a"
 */
export function mk(id) {
  if (!charts[id]) {
    const dom = document.getElementById(id);
    if (!dom) throw new Error("找不到图表容器：#" + id);

    const inst = echarts.init(dom, null, { renderer: "canvas" });

    // 包一层 setOption：瞬时模式下强制关掉动画，保证画布 immediately 就是终态
    const raw = inst.setOption.bind(inst);
    inst.setOption = (opt, ...rest) => {
      if (instant && opt && typeof opt === "object") {
        opt = Object.assign({ animation: false }, opt);
      }
      return raw(opt, ...rest);
    };

    charts[id] = inst;
  }
  return charts[id];
}

/** 某一屏里的图表全部重算尺寸 */
export function resizePrefix(prefix) {
  Object.keys(charts).forEach(k => {
    const c = charts[k];
    if (k.startsWith(prefix) && c && typeof c.resize === "function") c.resize();
  });
}

/** 窗口尺寸变化时全量重算 */
export function resizeAll() {
  Object.values(charts).forEach(c => {
    if (c && typeof c.resize === "function") c.resize();
  });
}

/** 销毁全部实例（切主题时用，销毁后 mk() 会按新配色重建） */
export function disposeAll() {
  Object.keys(charts).forEach(k => {
    try { charts[k].dispose(); } catch (e) { /* 已销毁则忽略 */ }
    delete charts[k];
  });
}
