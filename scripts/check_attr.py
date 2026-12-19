# -*- coding: utf-8 -*-
"""重跑后的自检：前 14 列与上一版逐格对比，再抽几部看主演 / 导演。"""
import csv
from pathlib import Path

NEW = Path(r"D:\实训\映数\csv\豆瓣属性_命中2306部.csv")
OLD = Path(r"D:\实训\映数\_dev\backup_csv_1210\豆瓣属性_命中2306部.csv")


def load(p):
    with p.open("r", encoding="gb18030", newline="") as f:
        return list(csv.DictReader(f))


new, old = load(NEW), load(OLD)
diff = 0
for a, b in zip(new, old):
    for k, v in b.items():
        if str(a.get(k)).strip().upper() != str(v).strip().upper():
            diff += 1
            if diff <= 5:
                print("差异:", a["movie_name"], k, repr(v), "->", repr(a.get(k)))
print("行数 新/旧:", len(new), len(old), "| 前 14 列差异格数:", diff)

cols = list(new[0].keys())
print("列:", cols)
full = [r for r in new if r["actors"].strip()]
print("带主演的记录:", len(full), "| 导演非空:", sum(1 for r in new if r["director"].strip()))
print("有评分但没有主演的:", sum(1 for r in new if r["douban_score"].strip() and not r["actors"].strip()))

hit = [r for r in new if r["movie_name"] in ("长津湖", "哪吒之魔童闹海", "流浪地球", "满江红", "战狼2", "捉妖记")]
for r in hit:
    print(r["movie_name"], r["list_year"], "|", r["director"], "|", r["actors"])
