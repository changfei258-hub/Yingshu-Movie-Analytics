-- 映数 · ads_genre_market.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

insert overwrite table ads_genre_market_cf
select
  year_num,
  genre_main,
  round(total_box_wan / 10000, 4) as box_yi,
  box_share,
  avg_rate,
  movie_cnt
from dws_year_genre_cf;
