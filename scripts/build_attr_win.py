# -*- coding: utf-8 -*-
"""映数(cf)：在本机生成「票房口碑宽表」与「豆瓣属性表」两份成品 CSV。
源：票房榜（本机已有）+ 两个公开豆瓣数据集（首次运行时下载，缓存在 源数据/）
输出：D:/实训/映数/csv/票房口碑宽表_3523部.csv、豆瓣属性_命中2306部.csv
"""
import os
import re
import sys
import urllib.request

sys.path.insert(0, r"D:\pylibs")

import pandas as pd

BASE = r"D:\实训\映数"
RAW = os.path.join(BASE, "源数据")
OUT_CSV = os.path.join(BASE, "csv")
MM = os.path.join(OUT_CSV, "票房榜_2015-2026_3523部.csv")
BIG = os.path.join(RAW, "douban_movie_info.csv")
SMALL = os.path.join(RAW, "douban_all_movies.csv")

URL_BIG = "https://hf-mirror.com/datasets/MangoGoes/douban_movie_info/resolve/main/douban_movie_info.csv"
URL_SMALL = "https://raw.githubusercontent.com/dengfuping/douban-movies-spider/main/data/douban_all_movies.csv"


def dl(url, dst):
    if os.path.exists(dst) and os.path.getsize(dst) > 1024 * 1024:
        print("已缓存:", os.path.basename(dst))
        return
    print("下载:", url)
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=180) as r, open(dst, "wb") as f:
        f.write(r.read())
    print("  完成 %.1f MB" % (os.path.getsize(dst) / 1048576))


def norm(s):
    s = (str(s) or "").strip().lower()
    return re.sub(r"[\s:：·\-—\(\)（）\[\]【】《》<>!！?？,，.。'\"“”/]", "", s)


def season_of(m, d):
    if (m == 1 and d >= 20) or (m == 2 and d <= 20):
        return "春节档"
    if 6 <= m <= 8:
        return "暑期档"
    if (m == 9 and d >= 25) or (m == 10 and d <= 8):
        return "国庆档"
    if m == 12 or (m == 11 and d >= 20):
        return "贺岁档"
    return "平日档"


def region_flag(c):
    c = str(c).strip()
    if c in ("", "nan", "None"):
        return "未知"
    return "国产" if "中国" in c else "进口"


def names(s, cap=12):
    """主演 / 导演串：'甲/乙/丙/' -> '甲/乙/丙'，最多留 cap 个，够检索也不把字段撑太长"""
    parts = [p.strip() for p in str(s or "").split("/") if p.strip()]
    return "/".join(parts[:cap])


def build_index():
    idx = {}
    big = pd.read_csv(BIG, dtype=str, low_memory=False,
                      usecols=["movie_name", "movie_id", "类型", "制片国家/地区", "上映日期", "score", "又名",
                               "actor_names", "director_names"],
                      on_bad_lines="skip")
    for _, r in big.iterrows():
        rec = {"score": r["score"], "genres": r["类型"], "country": r["制片国家/地区"],
               "douban_id": r["movie_id"], "src": "douban30k",
               "actors": names(r["actor_names"]), "director": names(r["director_names"], cap=3)}
        k = norm(r["movie_name"])
        if k:
            idx.setdefault(k, rec)
        for aka in str(r["又名"] or "").split("/"):
            k2 = norm(aka)
            if k2:
                idx.setdefault(k2, rec)

    small = pd.DataFrame()
    if os.path.exists(SMALL):
        small = pd.read_csv(SMALL, dtype=str, encoding="utf-8-sig",
                            usecols=["title", "rating", "genres", "countries"])
    for _, r in small.iterrows():
        rec = {"score": r["rating"], "genres": r["genres"], "country": r["countries"],
               "douban_id": "", "src": "douban2k", "actors": "", "director": ""}
        k = norm(r["title"])
        if k:
            idx.setdefault(k, rec)
    return idx


def main():
    os.makedirs(RAW, exist_ok=True)
    os.makedirs(OUT_CSV, exist_ok=True)
    dl(URL_BIG, BIG)
    try:
        dl(URL_SMALL, SMALL)
    except Exception as e:
        print("小表下载失败，仅用大表继续:", e)

    # 票房榜成品是 Excel 另存过的 GB18030，这里按同一编码读
    mm = pd.read_csv(MM, dtype=str, encoding="gb18030")
    idx = build_index()

    # 兜底：小表（douban2k）下载不到时，只靠大表会少命中一批（实测 2155 / 2306）。
    # 这批影片的评分、类型沿用上一版成品，保证重跑结果稳定；主演、导演只来自大表。
    OLD = os.path.join(OUT_CSV, "豆瓣属性_命中2306部.csv")
    old = {}
    if not os.path.exists(SMALL) and os.path.exists(OLD):
        o = pd.read_csv(OLD, dtype=str, encoding="gb18030").fillna("")
        for _, r in o.iterrows():
            if str(r["douban_score"]).strip():
                old[(str(r["maoyan_id"]).strip(), str(r["list_year"]).strip())] = {
                    "score": r["douban_score"], "genres": r["genres"], "country": r["country"],
                    "douban_id": r["douban_id"], "src": r["attr_src"]}
        print("小表不可用，按上一版成品兜底 %d 部" % len(old))

    rows = []
    for _, r in mm.iterrows():
        k = norm(r["movie_name"])
        rec = idx.get(k)
        if rec is None:
            rec = old.get((str(r["maoyan_id"]).strip(), str(r["list_year"]).strip()))
        rows.append({
            "maoyan_id": r["maoyan_id"], "movie_name": r["movie_name"],
            "list_year": r["list_year"], "release_date": r["release_date"],
            "box_total": r["box_total"], "avg_ticket_price": r["avg_ticket_price"],
            "avg_seats": r["avg_seats"],
            "douban_score": (rec or {}).get("score", ""),
            "genres": (rec or {}).get("genres", ""),
            "country": (rec or {}).get("country", ""),
            "douban_id": (rec or {}).get("douban_id", ""),
            "attr_src": (rec or {}).get("src", ""),
            "match_key": k if rec else "",
            # 主演 / 导演只有大表（douban30k）有，小表或兜底来的记录留空
            "actors": (rec or {}).get("actors", ""),
            "director": (rec or {}).get("director", ""),
        })
    attr = pd.DataFrame(rows)
    attr["matched"] = attr["douban_score"].replace("", pd.NA).notna()
    # 两份成品统一存 GB18030 无 BOM，与下游 prepare_ods_cf.py 的读取编码一致
    attr.to_csv(os.path.join(OUT_CSV, "豆瓣属性_命中2306部.csv"), index=False, encoding="gb18030")

    full = attr.copy()
    dt = pd.to_datetime(full["release_date"], errors="coerce")
    full["year"] = dt.dt.year
    full["month"] = dt.dt.month
    full["season"] = [season_of(int(m), int(d)) if pd.notna(m) and pd.notna(d) else "未知"
                      for m, d in zip(dt.dt.month.fillna(1), dt.dt.day.fillna(1))]
    full["region_type"] = full["country"].map(region_flag)
    for c in ["box_total", "avg_ticket_price", "avg_seats", "douban_score"]:
        full[c] = pd.to_numeric(full[c], errors="coerce")
    full["audience_wan"] = (full["box_total"] / full["avg_ticket_price"]).round(2)
    full.to_csv(os.path.join(OUT_CSV, "票房口碑宽表_3523部.csv"), index=False, encoding="gb18030")

    has_actor = attr["actors"].astype(str).str.len().gt(0).sum()
    print("完成：%d 部，命中 %d 部（%.1f%%），带主演 %d 部（%.1f%%）"
          % (len(full), attr.matched.sum(), attr.matched.mean() * 100, has_actor, has_actor / len(full) * 100))


if __name__ == "__main__":
    main()
