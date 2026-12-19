#!/bin/bash
# 映数 · ADS 结果回流 MySQL（Hive ORC -> 文本 -> Sqoop export）
# 用法：bash 04-sqoop_export.sh
set -e
export HADOOP_USER_NAME=hadoop
EXP=/tmp/ads_export
TBLS="ads_year_trend_cf ads_schedule_compare_cf ads_genre_market_cf ads_rate_box_scatter_cf ads_region_structure_cf ads_concentration_cf ads_top_movie_cf"

echo "[1/3] 清空 MySQL 目标表（重复回流不叠加）"
SQL="use movie_ads_cf;"
for T in $TBLS; do SQL="$SQL truncate table $T;"; done
mysql -uroot -pYOUR_PASSWORD -e "$SQL"

echo "[2/3] Hive 导出文本到 HDFS ${EXP}"
hive -e "
use movie_dw_cf;
insert overwrite directory '${EXP}/ads_year_trend_cf'       row format delimited fields terminated by ',' select * from ads_year_trend_cf;
insert overwrite directory '${EXP}/ads_schedule_compare_cf' row format delimited fields terminated by ',' select * from ads_schedule_compare_cf;
insert overwrite directory '${EXP}/ads_genre_market_cf'     row format delimited fields terminated by ',' select * from ads_genre_market_cf;
insert overwrite directory '${EXP}/ads_rate_box_scatter_cf' row format delimited fields terminated by ',' select * from ads_rate_box_scatter_cf;
insert overwrite directory '${EXP}/ads_region_structure_cf' row format delimited fields terminated by ',' select * from ads_region_structure_cf;
insert overwrite directory '${EXP}/ads_concentration_cf'    row format delimited fields terminated by ',' select * from ads_concentration_cf;
insert overwrite directory '${EXP}/ads_top_movie_cf'   row format delimited fields terminated by ',' select * from ads_top_movie_cf;
"

echo "[3/3] Sqoop export 到 movie_ads_cf"
for T in $TBLS; do
  echo "--- export $T"
  sqoop export \
    --connect "jdbc:mysql://YOUR_VM_IP:3306/movie_ads_cf?useUnicode=true&characterEncoding=utf8" \
    --username root --password YOUR_PASSWORD \
    --table "$T" \
    --export-dir "${EXP}/$T" \
    --input-fields-terminated-by ',' \
    --input-null-string '\N' --input-null-non-string '\N' \
    --batch -m 1
done

echo "--- MySQL 核对"
mysql -uroot -pYOUR_PASSWORD -e "
use movie_ads_cf;
select 'ads_year_trend_cf', count(*) from ads_year_trend_cf
union all select 'ads_schedule_compare_cf', count(*) from ads_schedule_compare_cf
union all select 'ads_genre_market_cf', count(*) from ads_genre_market_cf
union all select 'ads_rate_box_scatter_cf', count(*) from ads_rate_box_scatter_cf
union all select 'ads_region_structure_cf', count(*) from ads_region_structure_cf
union all select 'ads_concentration_cf', count(*) from ads_concentration_cf
union all select 'ads_top_movie_cf', count(*) from ads_top_movie_cf;"