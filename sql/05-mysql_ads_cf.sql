-- 映数 · MySQL 侧结果库（Sqoop 回流目标）
-- 执行：mysql -uroot -pYOUR_PASSWORD < 05-mysql_ads_cf.sql
create database if not exists movie_ads_cf default charset utf8mb4;
use movie_ads_cf;

create table if not exists ads_year_trend_cf(
  year_num     int,
  total_box_yi decimal(12,4),
  audience_cnt bigint,
  avg_price    decimal(10,2),
  movie_cnt    int,
  avg_rate     decimal(4,2),
  cr4          decimal(8,4),
  cr10         decimal(8,4)
) engine=InnoDB default charset utf8mb4;

create table if not exists ads_schedule_compare_cf(
  year_num      int,
  schedule_name varchar(32),
  box_yi        decimal(12,4),
  rate          decimal(4,2),
  movie_cnt     int,
  box_share     decimal(8,4),
  avg_seats     decimal(10,2)
) engine=InnoDB default charset utf8mb4;

create table if not exists ads_genre_market_cf(
  year_num   int,
  genre_main varchar(64),
  box_yi     decimal(12,4),
  share      decimal(8,4),
  rate       decimal(4,2),
  movie_cnt  int
) engine=InnoDB default charset utf8mb4;

create table if not exists ads_rate_box_scatter_cf(
  movie_name   varchar(128),
  release_year int,
  rate         decimal(4,1),
  box_yi       decimal(12,4),
  rating_band  varchar(32),
  box_band     varchar(32),
  quadrant     varchar(32)
) engine=InnoDB default charset utf8mb4;

create table if not exists ads_region_structure_cf(
  year_num    int,
  is_domestic int,
  box_yi      decimal(12,4),
  share       decimal(8,4),
  rate        decimal(4,2),
  movie_cnt   int
) engine=InnoDB default charset utf8mb4;

create table if not exists ads_concentration_cf(
  year_num     int,
  rank_in_year int,
  box_yi       decimal(12,4),
  cum_share    decimal(8,4),
  hhi          decimal(10,4)
) engine=InnoDB default charset utf8mb4;
create table if not exists ads_top_movie_cf(
  year_num      int,
  rank_in_year  int,
  movie_name    varchar(128),
  box_yi        decimal(12,4),
  rate          decimal(4,1),
  schedule_name varchar(32)
) engine=InnoDB default charset utf8mb4;