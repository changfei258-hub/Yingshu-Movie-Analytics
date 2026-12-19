-- =============================================================
-- 映数 · 数据装载与逐层计算
-- 执行：export HADOOP_USER_NAME=hadoop
--       hive -f 02-装载与计算_cf.sql --hivevar dt=2026-12-09
-- 顺序：DWD ← ODS；DWS ← DWD；ADS ← DWS/DWD
-- =============================================================

use movie_dw_cf;

-- -------------------------------------------------------------
-- 一、DWD 装载（ODS 两张关联，派生档期/评分档/票房档/人次）
-- -------------------------------------------------------------
insert overwrite table dwd_movie_detail_cf partition(dt='${dt}')
select
  m.maoyan_id                                        as movie_id,
  m.movie_name,
  m.release_date,
  case when m.release_date = '1970-01-01' then null else year(m.release_date) end as release_year,
  cast(m.list_year as int)                           as list_year,
  case
    when m.release_date is null or m.release_date = '' or m.release_date = '1970-01-01' then 'UNKNOWN'
    when substr(m.release_date,6,5) between '01-15' and '02-25' then 'SPRING'
    when substr(m.release_date,6,5) between '06-15' and '08-31' then 'SUMMER'
    when substr(m.release_date,6,5) between '09-25' and '10-08' then 'NATIONAL'
    when substr(m.release_date,6,5) >= '12-28' or substr(m.release_date,6,5) <= '01-03' then 'NEWYEAR'
    when substr(m.release_date,6,5) between '12-01' and '12-31' then 'HOLIDAY'
    else 'NORMAL'
  end                                                as schedule_code,
  case
    when m.release_date is null or m.release_date = '' or m.release_date = '1970-01-01' then '未知'
    when substr(m.release_date,6,5) between '01-15' and '02-25' then '春节档'
    when substr(m.release_date,6,5) between '06-15' and '08-31' then '暑期档'
    when substr(m.release_date,6,5) between '09-25' and '10-08' then '国庆档'
    when substr(m.release_date,6,5) >= '12-28' or substr(m.release_date,6,5) <= '01-03' then '元旦档'
    when substr(m.release_date,6,5) between '12-01' and '12-31' then '贺岁档'
    else '平日档'
  end                                                as schedule_name,
  split(d.genres,'/')[0]                             as genre_main,
  d.genres                                           as genre_all,
  d.country                                          as region,
  case when d.country like '%中国%' then 1 else 0 end as is_domestic,
  d.actors                                           as actors,
  d.director                                         as director,
  d.douban_score                                     as rate,
  case
    when d.douban_score is null then '未评分'
    when d.douban_score < 6.0  then '6分以下'
    when d.douban_score < 7.0  then '6-7分'
    when d.douban_score < 7.5  then '7-7.5分'
    when d.douban_score < 8.0  then '7.5-8分'
    else '8分以上'
  end                                                as rating_band,
  m.box_total_wan,
  m.box_total_wan * 10000                            as box_total_yuan,
  m.avg_ticket_price,
  m.avg_seats,
  cast(m.box_total_wan * 10000 / nullif(m.avg_ticket_price,0) as bigint) as audience_cnt,
  m.rank_no                                          as rank_in_year,
  case
    when m.box_total_wan < 10000  then '亿元以下'
    when m.box_total_wan < 50000  then '1-5亿'
    when m.box_total_wan < 100000 then '5-10亿'
    when m.box_total_wan < 300000 then '10-30亿'
    else '30亿以上'
  end                                                as box_band,
  case when m.rank_no <= 10 then 1 else 0 end        as is_top10
from ods_business_maoyan_year_f_d_cf m
left join ods_business_movie_attr_f_d_cf d
  on m.maoyan_id = d.maoyan_id and m.list_year = d.list_year
where m.movie_name is not null and m.movie_name <> '';

-- -------------------------------------------------------------
-- 二、DWS（5 张）
-- -------------------------------------------------------------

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

-- 2.2 年 × 档期（票房占比用窗口函数按年内归一）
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

-- 2.3 年 × 主类型（属性缺失统一归“未知”）
insert overwrite table dws_year_genre_cf
select
  t.list_year,
  t.genre_main,
  t.cnt,
  round(t.box, 2),
  round(t.rate, 2),
  round(t.box / sum(t.box) over (partition by t.list_year), 4)
from (
  select list_year,
         coalesce(genre_main, '未知') as genre_main,
         count(1)           as cnt,
         sum(box_total_wan) as box,
         avg(rate)          as rate
  from dwd_movie_detail_cf
  where dt = '${dt}'
  group by list_year, coalesce(genre_main, '未知')
) t;

-- 2.4 年 × 国产/进口
insert overwrite table dws_year_region_cf
select
  t.list_year,
  t.is_domestic,
  t.cnt,
  round(t.box, 2),
  round(t.rate, 2),
  round(t.box / sum(t.box) over (partition by t.list_year), 4)
from (
  select list_year, is_domestic,
         count(1)           as cnt,
         sum(box_total_wan) as box,
         avg(rate)          as rate
  from dwd_movie_detail_cf
  where dt = '${dt}'
  group by list_year, is_domestic
) t;

-- 2.5 评分档 × 票房档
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

-- -------------------------------------------------------------
-- 三、ADS（7 张）
-- -------------------------------------------------------------

-- 3.1 年度趋势线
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

-- 3.2 档期对比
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

-- 3.3 类型市场（堆叠图数据源）
insert overwrite table ads_genre_market_cf
select
  year_num,
  genre_main,
  round(total_box_wan / 10000, 4) as box_yi,
  box_share,
  avg_rate,
  movie_cnt
from dws_year_genre_cf;

-- 3.4 票房-评分散点（兑现度象限）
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
    when rate <  7.5 and box_total_wan >= 50000 then '低口碑高票房'
    else '双低'
  end as quadrant
from dwd_movie_detail_cf
where dt = '${dt}' and rate is not null;

-- 3.5 国产/进口结构
insert overwrite table ads_region_structure_cf
select
  year_num,
  is_domestic,
  round(total_box_wan / 10000, 4) as box_yi,
  box_share,
  avg_rate,
  movie_cnt
from dws_year_region_cf;

-- 3.6 集中度：帕累托累计占比 + HHI（分三步，每步只有 1—2 个作业）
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
-- 清理临时表
drop table if exists tmp_conc_cf;
drop table if exists tmp_hhi_cf;

-- 装完自检（把下面几条单独拿去跑，对照设计文档里的数字）
-- select count(1) from dwd_movie_detail_cf where dt='${dt}';                       -- 期望 3523
-- select count(1) from dwd_movie_detail_cf where dt='${dt}' and rate is not null;   -- 期望 2454
-- select round(sum(box_total_wan)/10000,1) from dwd_movie_detail_cf where dt='${dt}';-- 期望 5469.4
