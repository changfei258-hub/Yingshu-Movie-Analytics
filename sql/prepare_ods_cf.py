# -*- coding: utf-8 -*-
"""
生成可直接 put 到 HDFS 的 ODS 层 CSV（UTF-8 无 BOM）

为什么要这一步：
1. 原始 Excel 导出的 CSV 是 GBK 编码，Hive 表按 UTF-8 读，直接传中文全乱码；
2. 原始日期是 2015/7/16 这种斜杠格式，Hive 的 year()/substr() 解析不了，
   必须规范成 2015-07-16 才能派生上映年份和档期；
3. 票房榜原始列序是 movie_name,list_year,rank,... 与 ODS 表列序不一致，需要重排并补 dt、source；
4. 字段内若含英文逗号会把 textfile 表整行错列，统一替换成中文逗号。

用法：python prepare_ods_cf.py
"""
import csv
import sys
from pathlib import Path

BASE = Path(r"D:\实训\映数")
SRC_BOX = BASE / "csv" / "票房榜_2015-2026_3523部.csv"
SRC_ATTR = BASE / "csv" / "豆瓣属性_命中2306部.csv"
OUT_DIR = BASE / "sql" / "ods_ready"
OUT_DIR.mkdir(parents=True, exist_ok=True)

DT = "2026-12-09"          # 采集日期，与建表分区/装载日期保持一致
SOURCE = "maoyan_year"


def fix_date(s: str) -> str:
    """2015/7/16 -> 2015-07-16；已是标准格式原样返回；空值返回空串。"""
    s = (s or "").strip()
    if not s:
        return ""
    for sep in ("/", "."):
        if sep in s:
            parts = s.split(sep)
            if len(parts) == 3:
                y, m, d = (p.strip() for p in parts)
                return f"{int(y):04d}-{int(m):02d}-{int(d):02d}"
    return s


def clean_field(s: str) -> str:
    """去掉会破坏 textfile 行结构的字符：英文逗号、换行、制表符。"""
    s = (s or "").replace("\r", " ").replace("\n", " ").replace("\t", " ")
    return s.replace(",", "，")


def main():
    # ---------- 票房榜 -> ODS 10 列 ----------
    rows_out = 0
    comma_fixed = 0
    with SRC_BOX.open("r", encoding="gb18030", newline="") as f, \
            (OUT_DIR / "ods_maoyan_year.csv").open("w", encoding="utf-8", newline="") as w:
        reader = csv.DictReader(f)
        writer = csv.writer(w, lineterminator="\n")
        writer.writerow(["dt", "rank_no", "movie_name", "release_date", "box_total_wan",
                         "avg_ticket_price", "avg_seats", "maoyan_id", "list_year", "source"])
        for r in reader:
            name = (r.get("movie_name") or "").strip()
            if not name:
                continue
            if "," in name:
                comma_fixed += 1
            writer.writerow([
                DT,
                (r.get("rank") or "").strip(),
                clean_field(name),
                fix_date(r.get("release_date")),
                (r.get("box_total") or "").strip(),
                (r.get("avg_ticket_price") or "").strip(),
                (r.get("avg_seats") or "").strip(),
                (r.get("maoyan_id") or "").strip(),
                (r.get("list_year") or "").strip(),
                SOURCE,
            ])
            rows_out += 1
    print(f"票房榜：{rows_out} 行，片名含英文逗号已替换 {comma_fixed} 条")

    # ---------- 豆瓣属性 -> ODS 16 列（列序与目标表一致，只做编码/日期/逗号规整） ----------
    rows_attr = 0
    with SRC_ATTR.open("r", encoding="gb18030", newline="") as f, \
            (OUT_DIR / "ods_movie_attr.csv").open("w", encoding="utf-8", newline="") as w:
        reader = csv.DictReader(f)
        writer = csv.writer(w, lineterminator="\n")
        writer.writerow(["maoyan_id", "movie_name", "list_year", "release_date", "box_total",
                         "avg_ticket_price", "avg_seats", "douban_score", "genres", "country",
                         "douban_id", "attr_src", "match_key", "actors", "director", "matched"])
        for r in reader:
            writer.writerow([
                (r.get("maoyan_id") or "").strip(),
                clean_field(r.get("movie_name")),
                (r.get("list_year") or "").strip(),
                fix_date(r.get("release_date")),
                (r.get("box_total") or "").strip(),
                (r.get("avg_ticket_price") or "").strip(),
                (r.get("avg_seats") or "").strip(),
                (r.get("douban_score") or "").strip(),
                clean_field(r.get("genres")),
                clean_field(r.get("country")),
                (r.get("douban_id") or "").strip(),
                (r.get("attr_src") or "").strip(),
                clean_field(r.get("match_key")),
                clean_field(r.get("actors")),
                clean_field(r.get("director")),
                (r.get("matched") or "").strip().upper(),
            ])
            rows_attr += 1
    print(f"豆瓣属性：{rows_attr} 行")

    print("输出目录：", OUT_DIR)


if __name__ == "__main__":
    sys.exit(main())
