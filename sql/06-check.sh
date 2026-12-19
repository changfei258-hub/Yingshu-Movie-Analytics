#!/bin/bash
export HADOOP_USER_NAME=hadoop
DT=${1:-2026-12-09}

q() { hive -e "use movie_dw_cf; $1;" 2>/dev/null | sed -n '2p'; }

echo "==== 映数 七项核对  dt=${DT} ===="
printf "%-10s %s\n" "1 影片数"   "$(q "select count(1) from dwd_movie_detail_cf where dt='${DT}'")"
printf "%-10s %s\n" "2 有评分"   "$(q "select count(1) from dwd_movie_detail_cf where dt='${DT}' and rate is not null")"
printf "%-10s %s\n" "3 总票房亿" "$(q "select round(sum(box_total_wan)/10000,1) from dwd_movie_detail_cf where dt='${DT}'")"
printf "%-10s %s\n" "4 趋势"     "$(q "select count(1) from ads_year_trend_cf")"
printf "%-10s %s\n" "5 散点"     "$(q "select count(1) from ads_rate_box_scatter_cf")"
printf "%-10s %s\n" "6 集中度"   "$(q "select count(1) from ads_concentration_cf")"
printf "%-10s %s\n" "7 榜单"     "$(q "select count(1) from ads_top_movie_cf")"
echo "期望 3523 / 2306 / 5469.4 / 12 / 2306 / 3523 / 240"
