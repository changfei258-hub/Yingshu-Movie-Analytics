-- 映数 · dws_year_schedule.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

insert overwrite table dws_year_schedule_cf
select
  t.list_year,
  t.schedule_code,
  t.schedule_name,
  t.cnt,
  round(t.box, 2),
  round(t.rate, 2),
  round(t.seats, 2),
  round(t.box / sum(t.box) over (partition by t.list_year), 4)
from (
  select list_year, schedule_code, schedule_name,
         count(1)              as cnt,
         sum(box_total_wan)    as box,
         avg(rate)             as rate,
         avg(avg_seats)        as seats
  from dwd_movie_detail_cf
  where dt = '${dt}'
  group by list_year, schedule_code, schedule_name
) t;
