# -*- coding: utf-8 -*-
"""把 02-装载与计算_cf.sql / 02b-集中度_cf.sql 拆成 flow 2.0 需要的逐表 SQL，
并生成 basic.flow / flow20.project，最后打成 azkaban 上传包。

用法：D:\\anaconda3\\python.exe build_flow_pkg.py
产物：D:\\实训\\映数\\sql\\azkaban_movie_dw_cf_v4\\ 与同名 zip
"""
import os
import re
import zipfile

SRC_DIR = r"D:\实训\映数\sql\_cluster"
OUT_DIR = r"D:\实训\映数\sql\azkaban_movie_dw_cf_v4"
DT = "2026-12-09"          # 与现有 DWD 分区一致，保证重跑结果可比

raw = open(os.path.join(SRC_DIR, "02-装载与计算_cf.sql"), encoding="utf-8").read().lstrip("\ufeff")
raw_b = open(os.path.join(SRC_DIR, "02b-集中度_cf.sql"), encoding="utf-8").read().lstrip("\ufeff")

def cut(text, start_mark, end_mark=None):
    i = text.index(start_mark)
    if end_mark is None:
        return text[i:].strip()
    j = text.find(end_mark, i + len(start_mark))   # 必须从起点之后找，否则会撞到前面的分隔注释
    if j < 0:
        j = len(text)
    return text[i:j].strip()

# ---- 1. DWD ----
dwd = cut(raw, "insert overwrite table dwd_movie_detail_cf", "-- ----")

# ---- 2. 五张 DWS ----
dws = {}
dws["overview"] = cut(raw, "-- 2.1 年度总览", "-- 2.2")
dws["schedule"] = cut(raw, "insert overwrite table dws_year_schedule_cf", "-- 2.3")
dws["genre"] = cut(raw, "insert overwrite table dws_year_genre_cf", "-- 2.4")
dws["region"] = cut(raw, "insert overwrite table dws_year_region_cf", "-- 2.5")
dws["band"] = cut(raw, "insert overwrite table dws_rate_box_band_cf", "-- -------------------------------------------------------------\n-- 三、ADS")

# ---- 3. ADS ----
ads = {}
ads["trend"] = cut(raw, "insert overwrite table ads_year_trend_cf", "-- 3.2")
ads["schedule"] = cut(raw, "insert overwrite table ads_schedule_compare_cf", "-- 3.3")
ads["genre"] = cut(raw, "insert overwrite table ads_genre_market_cf", "-- 3.4")

# 3.4 散点：原始文件是四类，实际库与文档是六类，这里换成六类口径
scatter = cut(raw, "insert overwrite table ads_rate_box_scatter_cf", "-- 3.5")
old_case = re.search(r"  case\n    when rate >= 7\.5.*?end as quadrant", scatter, re.S).group(0)
new_case = """  case
    when rate >= 7.5 and box_total_wan >= 50000 then '高口碑高票房'
    when rate >= 7.5 and box_total_wan <  50000 then '高口碑低票房'
    when rate >= 7.0 and box_total_wan >= 50000 then '中口碑高票房'
    when rate >= 7.0 and box_total_wan <  50000 then '中口碑低票房'
    when rate <  7.0 and box_total_wan >= 50000 then '低口碑高票房'
    else '低口碑低票房'
  end as quadrant"""
ads["scatter"] = scatter.replace(old_case, new_case)

ads["region"] = cut(raw, "insert overwrite table ads_region_structure_cf", "-- 3.6")

# 3.6 集中度用 02b 的三步式（单条语句会被拆成多阶段而读空目录失败）
conc = cut(raw_b, "-- 3.6-1 每年 HHI", "-- 3.7")
conc = conc.replace("-- 清理临时表，保持库表清单为 20 张", "")
ads["concentration"] = conc.strip() + "\n\ndrop table if exists tmp_hhi_cf;\ndrop table if exists tmp_conc_cf;"

ads["top"] = cut(raw, "-- 3.7 年度 Top20 榜单", "-- 清理临时表")

# ---- 4. 落盘 ----
os.makedirs(OUT_DIR, exist_ok=True)
files = {
    "sql/dwd_movie_detail.sql": dwd,
    "sql/dws_year_overview.sql": dws["overview"],
    "sql/dws_year_schedule.sql": dws["schedule"],
    "sql/dws_year_genre.sql": dws["genre"],
    "sql/dws_year_region.sql": dws["region"],
    "sql/dws_rate_box_band.sql": dws["band"],
    "sql/ads_year_trend.sql": ads["trend"],
    "sql/ads_schedule_compare.sql": ads["schedule"],
    "sql/ads_genre_market.sql": ads["genre"],
    "sql/ads_rate_box_scatter.sql": ads["scatter"],
    "sql/ads_region_structure.sql": ads["region"],
    "sql/ads_concentration.sql": ads["concentration"],
    "sql/ads_top_movie.sql": ads["top"],
}
head = "-- 映数 · {name}\n-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行\nuse movie_dw_cf;\n\n"
for rel, body in files.items():
    path = os.path.join(OUT_DIR, rel.replace("/", os.sep))
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, "w", encoding="utf-8", newline="\n").write(head.format(name=os.path.basename(rel)) + body + "\n")

# ---- 5. flow 定义 ----
REMOTE = "/home/hadoop/ying_shu_sql/flow_v4"

RUN_SH = """#!/bin/bash
# 映数 · Azkaban 单节点执行器：跑一个 .sql，dt 由参数传入（默认 %s）
# Azkaban 的 command 类型不走 shell，所以环境变量统一在这里 export
set -e
SQL=$1
DT=${2:-%s}
export HADOOP_USER_NAME=hadoop
export HADOOP_HOME=/usr/local/hadoop
export HADOOP_CONF_DIR=/usr/local/hadoop/etc/hadoop
export HADOOP_CLIENT_OPTS=-Xmx768m
export PATH=$PATH:/usr/local/hadoop/bin:/usr/local/hadoop/sbin
exec /opt/module/hive/bin/hive -f /home/hadoop/ying_shu_sql/flow_v4/$SQL --hivevar dt=$DT
""" % (DT, DT)
open(os.path.join(OUT_DIR, "run_sql.sh"), "w", encoding="utf-8", newline="\n").write(RUN_SH)

def node(name, sql, deps, typ="command"):
    out = "  - name: %s\n    type: %s\n" % (name, typ)
    if deps:
        out += "    dependsOn:\n" + "".join("      - %s\n" % d for d in deps)
    if typ == "command":
        # 注意：Azkaban 的 command job 不走 shell（ProcessJob 直接把字符串拆成命令），
        # 所以不能写 `export A=b; hive ...` 这种带分号的形式，统一交给 run_sql.sh 包一层。
        out += ("    config:\n      command: bash %s/run_sql.sh %s %s\n" % (REMOTE, sql, DT))
    return out

flow = ["nodes:\n"]
flow.append(node("dwd_movie_detail", "dwd_movie_detail.sql", []))

# DWS 层：两两并行（overview ∥ schedule → genre ∥ region → band）
# master 只有 5.4G 内存，7 个 hive 一起起会被 OOM killer 杀掉（exit 137），
# 实测同时跑 2 个是安全的，所以并行宽度卡在 2。
flow.append(node("dws_year_overview", "dws_year_overview.sql", ["dwd_movie_detail"]))
flow.append(node("dws_year_schedule", "dws_year_schedule.sql", ["dwd_movie_detail"]))
flow.append(node("dws_year_genre", "dws_year_genre.sql", ["dws_year_overview"]))
flow.append(node("dws_year_region", "dws_year_region.sql", ["dws_year_schedule"]))
flow.append(node("dws_rate_box_band", "dws_rate_box_band.sql", ["dws_year_genre"]))

# 收口节点：5 张 DWS 全落地才允许算 ADS，避免 ADS 抢在 DWS 前面开跑把内存顶爆
flow.append(node("dws_done", None, [
    "dws_year_overview", "dws_year_schedule", "dws_year_genre",
    "dws_year_region", "dws_rate_box_band"], typ="noop"))

# ADS 层：同样两两并行，各自挂自己那张 DWS
flow.append(node("ads_year_trend", "ads_year_trend.sql", ["dws_done"]))
flow.append(node("ads_schedule_compare", "ads_schedule_compare.sql", ["dws_done"]))
flow.append(node("ads_genre_market", "ads_genre_market.sql", ["ads_year_trend"]))
flow.append(node("ads_rate_box_scatter", "ads_rate_box_scatter.sql", ["ads_schedule_compare"]))
flow.append(node("ads_region_structure", "ads_region_structure.sql", ["ads_genre_market"]))
flow.append(node("ads_concentration", "ads_concentration.sql", ["ads_rate_box_scatter"]))
flow.append(node("ads_top_movie", "ads_top_movie.sql", ["ads_region_structure"]))

flow.append(node("final", None, ["ads_concentration", "ads_top_movie"], typ="noop"))

open(os.path.join(OUT_DIR, "basic.flow"), "w", encoding="utf-8", newline="\n").write("".join(flow))
open(os.path.join(OUT_DIR, "flow20.project"), "w", encoding="utf-8", newline="\n").write(
    "azkaban-flow-version: 2.0\n")

readme = """映数 · Azkaban 调度包（flow 2.0）
=====================================
来源：课程 Azkaban 资料的 basic.flow 写法（dependsOn 串 DAG，节点里跑 hive -f）

上传前先把 sql 放进集群（每个节点从固定路径读）：
  /home/hadoop/ying_shu_sql/flow_v4/*.sql

把本 zip（含 basic.flow / flow20.project）上传到 Azkaban，建项目 movie_dw_cf_v4，
flow 名 basic，执行即可。

参数：dt=%s（DWD 分区，重跑结果与现有数据一致）
""" % DT
open(os.path.join(OUT_DIR, "README.txt"), "w", encoding="utf-8", newline="\n").write(readme)

# ---- 6. 打包 ----
zip_path = r"D:\实训\映数\sql\azkaban_movie_dw_cf_v4.zip"
with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
    for f in ("basic.flow", "flow20.project", "README.txt"):
        z.write(os.path.join(OUT_DIR, f), f)

print("生成完成：")
for rel in files:
    p = os.path.join(OUT_DIR, rel.replace("/", os.sep))
    print("  %-34s %5d B" % (rel, os.path.getsize(p)))
print("  basic.flow / flow20.project / README.txt")
print("zip:", zip_path, os.path.getsize(zip_path), "B")
