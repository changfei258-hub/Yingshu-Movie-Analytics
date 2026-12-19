-- 映数 · ads_top_movie.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

-- 3.7 年度 Top20 榜单
insert overwrite table ads_top_movie_cf
select
  list_year,
  rank_in_year,
  movie_name,
  round(box_total_wan / 10000, 4) as box_yi,
  rate,
  schedule_name
from dwd_movie_detail_cf
where dt = '${dt}' and rank_in_year <= 20;
