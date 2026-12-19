#!/bin/bash
# =============================================================
# 映数 · 一键上传 + 建库建表 + 逐层计算
# 用法：把本目录整体传到 master 的 /home/hadoop/ying_shu_sql/，然后 hadoop 用户执行：
#       cd /home/hadoop/ying_shu_sql && bash 03-上传并导入.sh 2026-12-09
# 参数：$1 = 业务日期 dt，省略则默认 2026-12-09
# =============================================================
set -e

DT=${1:-2026-12-09}
export HADOOP_USER_NAME=hadoop

echo "=============================================="
echo " [1/4] 建 HDFS 目录并上传 ODS 源文件"
echo "=============================================="
hdfs dfs -mkdir -p /origin_data/movie/maoyan_year \
                 /origin_data/movie/movie_attr \
                 /origin_data/movie/maoyan_boxoffice

hdfs dfs -put -f ods_ready/ods_maoyan_year.csv /origin_data/movie/maoyan_year/
hdfs dfs -put -f ods_ready/ods_movie_attr.csv  /origin_data/movie/movie_attr/

echo "--- 落盘结果 ---"
hdfs dfs -ls /origin_data/movie/maoyan_year /origin_data/movie/movie_attr
echo "--- 行数（应分别为 3524 / 3524，含 1 行表头）---"
hdfs dfs -cat /origin_data/movie/maoyan_year/ods_maoyan_year.csv | wc -l
hdfs dfs -cat /origin_data/movie/movie_attr/ods_movie_attr.csv   | wc -l

echo
echo "=============================================="
echo " [2/4] 建库建表（ODS 3 / DIM 4 / DWD 1 / DWS 5 / ADS 7，共 20 张）"
echo "=============================================="
hive -f 01-建库建表_cf.sql

echo
echo "=============================================="
echo " [3/4] DWD 装载 + DWS/ADS 计算（dt=${DT}）"
echo "=============================================="
hive --hivevar dt="${DT}" -f 02-装载与计算_cf.sql

echo
echo "=============================================="
echo " [4/4] 结果核对（对照设计文档的实算数字）"
echo "=============================================="
hive -e "
use movie_dw_cf;
select 'DWD 影片数' as metric, count(1) as val from dwd_movie_detail_cf where dt='${DT}'
union all
select '有评分影片数', count(1) from dwd_movie_detail_cf where dt='${DT}' and rate is not null
union all
select '总票房(亿)', cast(round(sum(box_total_wan)/10000,1) as string) from dwd_movie_detail_cf where dt='${DT}'
union all
select 'ADS 趋势行数', count(1) from ads_year_trend_cf
union all
select 'ADS 散点行数', count(1) from ads_rate_box_scatter_cf
union all
select 'ADS 集中度行数', count(1) from ads_concentration_cf;
"

echo
echo "期望：3523 / 2306 / 5469.4 亿；ADS 趋势 12 行、散点 2306 行、集中度 3523 行"
echo "全部对上就说明数仓跑通了，下一步接 Azkaban 调度。"
