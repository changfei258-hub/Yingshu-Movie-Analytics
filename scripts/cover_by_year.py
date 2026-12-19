# -*- coding: utf-8 -*-
"""主演覆盖率：按年度榜年份统计。"""
import csv
from collections import defaultdict
from pathlib import Path

p = Path(r"D:\实训\映数\csv\豆瓣属性_命中2306部.csv")
tot, has, rated = defaultdict(int), defaultdict(int), defaultdict(int)
with p.open("r", encoding="gb18030", newline="") as f:
    for r in csv.DictReader(f):
        y = r["list_year"]
        tot[y] += 1
        if r["actors"].strip():
            has[y] += 1
        if r["douban_score"].strip():
            rated[y] += 1
for y in sorted(tot):
    print(y, "记录", tot[y], "| 有评分", rated[y], "| 有主演", has[y], "(%.0f%%)" % (has[y] / tot[y] * 100))
