-- 映数 · ads_year_trend.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

insert overwrite table ads_year_trend_cf
select
  year_num,
  round(total_box_wan / 10000, 4) as total_box_yi,
  total_audience,
  avg_price,
  movie_cnt,
  avg_rate,
  cr4,
  cr10
from dws_year_overview_cf;
