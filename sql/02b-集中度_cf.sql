-- =============================================================
-- 映数 · 02b 补跑：3.6 集中度 + 3.7 榜单
-- 用途：02 前面 11 条已成功落表，只需补最后两条时单独跑本文件
-- 执行：hive --hivevar dt=2026-12-09 -f 02b-集中度_cf.sql
-- 说明：3.6 拆成三步（HHI 小表 / 帕累托中间表 / 两小表合表），
--       每步 1—2 个作业，避开单条语句被拆成 4 个阶段后最后一段读空目录失败
-- =============================================================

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

-- 清理临时表，保持库表清单为 20 张
drop table if exists tmp_hhi_cf;
drop table if exists tmp_conc_cf;
