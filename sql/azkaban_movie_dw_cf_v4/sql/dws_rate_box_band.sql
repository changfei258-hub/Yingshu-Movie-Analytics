-- 映数 · dws_rate_box_band.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

insert overwrite table dws_rate_box_band_cf
select
  rating_band,
  box_band,
  count(1),
  round(sum(box_total_wan), 2),
  round(avg(rate), 2)
from dwd_movie_detail_cf
where dt = '${dt}'
group by rating_band, box_band;
