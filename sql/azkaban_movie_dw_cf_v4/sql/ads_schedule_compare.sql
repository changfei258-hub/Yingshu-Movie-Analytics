-- 映数 · ads_schedule_compare.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

insert overwrite table ads_schedule_compare_cf
select
  year_num,
  schedule_name,
  round(total_box_wan / 10000, 4) as box_yi,
  avg_rate,
  movie_cnt,
  box_share,
  avg_seats
from dws_year_schedule_cf;
