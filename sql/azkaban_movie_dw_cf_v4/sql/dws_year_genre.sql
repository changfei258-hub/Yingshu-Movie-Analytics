-- 映数 · dws_year_genre.sql
-- 由 02-装载与计算_cf.sql 拆分，供 Azkaban flow2.0 单节点执行
use movie_dw_cf;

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
