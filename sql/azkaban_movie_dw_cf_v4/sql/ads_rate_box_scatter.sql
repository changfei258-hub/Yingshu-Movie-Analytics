-- 映数 · ads_rate_box_scatter.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

insert overwrite table ads_rate_box_scatter_cf
select
  movie_name,
  release_year,
  rate,
  round(box_total_wan / 10000, 4) as box_yi,
  rating_band,
  box_band,
  case
    when rate >= 7.5 and box_total_wan >= 50000 then '高口碑高票房'
    when rate >= 7.5 and box_total_wan <  50000 then '高口碑低票房'
    when rate >= 7.0 and box_total_wan >= 50000 then '中口碑高票房'
    when rate >= 7.0 and box_total_wan <  50000 then '中口碑低票房'
    when rate <  7.0 and box_total_wan >= 50000 then '低口碑高票房'
    else '低口碑低票房'
  end as quadrant
from dwd_movie_detail_cf
where dt = '${dt}' and rate is not null;
