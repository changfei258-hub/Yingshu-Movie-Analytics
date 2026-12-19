-- 映数 · dwd_movie_detail.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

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
