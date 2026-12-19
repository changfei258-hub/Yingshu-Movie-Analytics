-- 映数 · ads_concentration.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

-- 3.6-1 每年 HHI（12 行小表）
drop table if exists tmp_hhi_cf;
create table tmp_hhi_cf stored as orc as
select t.list_year,
       sum(pow(t.box_wan, 2)) / pow(max(t.y_total), 2) * 10000 as hhi
from (
  select d.list_year, d.box_total_wan as box_wan, s.y_total
  from dwd_movie_detail_cf d
  join (
    select list_year, sum(box_total_wan) as y_total
    from dwd_movie_detail_cf
    where dt = '${dt}'
    group by list_year
  ) s on d.list_year = s.list_year
  where d.dt = '${dt}'
) t
group by t.list_year;

-- 3.6-2 帕累托累计占比（中间表，只带窗口）
drop table if exists tmp_conc_cf;
create table tmp_conc_cf stored as orc as
select
  a.list_year,
  a.rank_in_year,
  a.box_total_wan as box_wan,
  sum(a.box_total_wan) over (
    partition by a.list_year order by a.box_total_wan desc
    rows between unbounded preceding and current row
  ) / sum(a.box_total_wan) over (partition by a.list_year) as cum_share
from dwd_movie_detail_cf a
where a.dt = '${dt}';

-- 3.6-3 两小表合表写入 ADS（无窗口无排序，mapjoin）
insert overwrite table ads_concentration_cf
select /*+ MAPJOIN(h) */
  c.list_year,
  c.rank_in_year,
  round(c.box_wan / 10000, 4),
  round(c.cum_share, 4),
  round(h.hhi, 2)
from tmp_conc_cf c
join tmp_hhi_cf h on c.list_year = h.list_year;

drop table if exists tmp_hhi_cf;
drop table if exists tmp_conc_cf;
