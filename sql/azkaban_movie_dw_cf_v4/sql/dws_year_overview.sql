-- 映数 · dws_year_overview.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

-- 2.1 年度总览（含 CR4 / CR10）
insert overwrite table dws_year_overview_cf
select
  list_year,
  count(1),
  round(sum(box_total_wan), 2),
  sum(audience_cnt),
  round(avg(avg_ticket_price), 2),
  round(avg(rate), 2),
  round(sum(if(rank_in_year <= 4,  box_total_wan, 0)) / sum(box_total_wan), 4),
  round(sum(if(rank_in_year <= 10, box_total_wan, 0)) / sum(box_total_wan), 4)
from dwd_movie_detail_cf
where dt = '${dt}'
group by list_year;
