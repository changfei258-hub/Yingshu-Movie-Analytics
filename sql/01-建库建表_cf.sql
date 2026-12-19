-- =============================================================
-- 映数 · 中国电影票房与口碑数仓  建库建表脚本
-- 库：movie_dw_cf    执行：export HADOOP_USER_NAME=hadoop; hive -f 01-建库建表_cf.sql
-- 层级：ODS(3) → DIM(4) → DWD(1) → DWS(5) → ADS(7)
-- 所有表带 _cf 后缀；ODS 外部表指向 /origin_data/movie/*，其余内表
-- =============================================================

create database if not exists movie_dw_cf;
use movie_dw_cf;

-- -------------------------------------------------------------
-- 一、ODS 贴源层（外部表，textfile，跳过表头）
-- -------------------------------------------------------------

-- 1) 猫眼年度票房榜（全量、日装载）
create external table if not exists ods_business_maoyan_year_f_d_cf(
  dt               string        comment '采集日期',
  rank_no          int           comment '年度排名',
  movie_name       string        comment '影片名称',
  release_date     string        comment '上映日期',
  box_total_wan    decimal(18,4) comment '年度总票房(万元)',
  avg_ticket_price decimal(10,4) comment '平均票价(元)',
  avg_seats        decimal(10,2) comment '场均人次',
  maoyan_id        string        comment '猫眼影片ID',
  list_year        string        comment '所属年度榜',
  source           string        comment '来源'
) comment '猫眼年度票房榜ODS'
row format delimited fields terminated by ','
stored as textfile
location '/origin_data/movie/maoyan_year'
tblproperties ('skip.header.line.count'='1');

-- 2) 猫眼日票房快照（按 dt 分区、增量；由 Azkaban 每日采集写入）
create external table if not exists ods_business_maoyan_boxoffice_i_d_cf(
  movie_id    string        comment '影片ID',
  movie_name  string        comment '影片名称',
  box_daily   decimal(18,4) comment '当日票房(万元)',
  box_total   decimal(18,4) comment '累计票房(万元)',
  show_count  int           comment '当日场次',
  audience    int           comment '当日观影人次',
  avg_seats   decimal(10,2) comment '场均人次',
  seat_rate   decimal(10,4) comment '上座率',
  box_rate    decimal(10,4) comment '票房占比',
  rank_no     int           comment '当日排名',
  release_info string       comment '上映天数描述',
  source      string        comment '来源'
) comment '猫眼日票房快照ODS'
partitioned by (dt string comment '快照日期')
row format delimited fields terminated by ','
stored as textfile
location '/origin_data/movie/maoyan_boxoffice'
tblproperties ('skip.header.line.count'='1');

-- 3) 豆瓣影片属性（全量，字段顺序与 ods_movie_attr.csv 一致，按位置映射）
create external table if not exists ods_business_movie_attr_f_d_cf(
  maoyan_id        string        comment '猫眼ID',
  movie_name       string        comment '片名',
  list_year        string        comment '年度榜年份',
  release_date     string        comment '上映日期',
  box_total        decimal(18,4) comment '票房(万元)',
  avg_ticket_price decimal(10,4) comment '平均票价(元)',
  avg_seats        decimal(10,2) comment '场均人次',
  douban_score     decimal(4,1)  comment '豆瓣评分(0-10)',
  genres           string        comment '类型(斜杠分隔)',
  country          string        comment '制片国家地区(斜杠分隔)',
  douban_id        string        comment '豆瓣ID(未命中为空)',
  attr_src         string        comment '属性来源 douban30k/douban2k',
  match_key        string        comment '命中的归一化片名',
  actors           string        comment '主演(斜杠分隔,取前12位)',
  director         string        comment '导演(斜杠分隔)',
  matched          string        comment '是否匹配 true/false'
) comment '豆瓣影片属性ODS'
row format delimited fields terminated by ','
stored as textfile
location '/origin_data/movie/movie_attr'
tblproperties ('skip.header.line.count'='1');

-- -------------------------------------------------------------
-- 二、DIM 公共维度层
-- -------------------------------------------------------------

create table if not exists dim_schedule_cf(
  schedule_code string comment '档期编码',
  schedule_name string comment '档期名称',
  start_md      string comment '起始月日',
  end_md        string comment '结束月日',
  remark        string comment '说明'
) comment '档期维度'
stored as orc;

create table if not exists dim_genre_cf(
  genre_name  string comment '类型名称',
  genre_group string comment '类型大类(故事/动画/纪录)'
) comment '类型维度'
stored as orc;

create table if not exists dim_year_cf(
  year_num    int    comment '年份',
  decade      string comment '年代',
  is_pandemic int    comment '是否疫情年(2020-2022)'
) comment '年份维度'
stored as orc;

create table if not exists dim_box_band_cf(
  band_code string        comment '分档编码',
  band_name string        comment '分档名称',
  min_wan   decimal(18,2) comment '票房下限(万元)',
  max_wan   decimal(18,2) comment '票房上限(万元)'
) comment '票房分档维度'
stored as orc;

-- 档期维数据（Hive 多行 values 兼容性差，统一用 union all 构造；用 overwrite 保证重跑幂等）
insert overwrite table dim_schedule_cf
select 'SPRING','春节档','0115','0225','农历新年前后，近似区间'
union all select 'SUMMER','暑期档','0615','0831','学生假期'
union all select 'NATIONAL','国庆档','0925','1008','国庆假期'
union all select 'NEWYEAR','元旦档','1228','0103','跨年'
union all select 'HOLIDAY','贺岁档','1201','1231','年末贺岁'
union all select 'NORMAL','平日档','0000','0000','以上都不命中'
union all select 'UNKNOWN','未知','0000','0000','上映日期缺失或为1970-01-01占位';

insert overwrite table dim_box_band_cf
select 'B1','亿元以下',0,10000
union all select 'B2','1-5亿',10000,50000
union all select 'B3','5-10亿',50000,100000
union all select 'B4','10-30亿',100000,300000
union all select 'B5','30亿以上',300000,9999999;

-- 年份维：2015—2026，疫情年打标
insert overwrite table dim_year_cf
select y, concat(cast(y/10*10 as int),'年代'),
       case when y between 2020 and 2022 then 1 else 0 end
from (select explode(array(2015,2016,2017,2018,2019,2020,2021,2022,2023,2024,2025,2026)) as y) t;

-- -------------------------------------------------------------
-- 三、DWD 明细宽表（23 列，核心表）
-- -------------------------------------------------------------
-- 每行 = 年度榜上的一条记录：同一部片跨年或重映会在不同年度榜各占一行，
-- 票房是「该片在该年度榜内的票房」，年度大盘按行求和即为当年总票房

create table if not exists dwd_movie_detail_cf(
  movie_id         string        comment '影片ID(猫眼)',
  movie_name       string        comment '影片名称',
  release_date     string        comment '上映日期',
  release_year     int           comment '上映年份',
  list_year        int           comment '年度榜年份',
  schedule_code    string        comment '档期编码',
  schedule_name    string        comment '档期名称',
  genre_main       string        comment '主类型',
  genre_all        string        comment '全部类型',
  region           string        comment '出品地区',
  is_domestic      int           comment '是否国产(1是0否)',
  actors           string        comment '主演(斜杠分隔)',
  director         string        comment '导演(斜杠分隔)',
  rate             decimal(4,1)  comment '豆瓣评分',
  rating_band      string        comment '评分档(<6/6-7/7-7.5/7.5-8/8+)',
  box_total_wan    decimal(18,4) comment '总票房(万元)',
  box_total_yuan   decimal(20,2) comment '总票房(元)',
  avg_ticket_price decimal(10,4) comment '平均票价(元)',
  avg_seats        decimal(10,2) comment '场均人次',
  audience_cnt     bigint        comment '观影人次(派生)',
  rank_in_year     int           comment '年度排名',
  box_band         string        comment '票房分档',
  is_top10         int           comment '是否年度前十'
) comment '影片明细宽表'
partitioned by (dt string comment '统计日期')
stored as orc;

-- -------------------------------------------------------------
-- 四、DWS 轻度汇总层（5 张）
-- -------------------------------------------------------------

create table if not exists dws_year_overview_cf(
  year_num       int           comment '年份',
  movie_cnt      int           comment '影片数',
  total_box_wan  decimal(18,2) comment '总票房(万元)',
  total_audience bigint        comment '观影人次',
  avg_price      decimal(10,2) comment '平均票价',
  avg_rate       decimal(4,2)  comment '平均评分',
  cr4            decimal(8,4)  comment '前4名票房占比',
  cr10           decimal(8,4)  comment '前10名票房占比'
) comment '年度总览DWS'
stored as orc;

create table if not exists dws_year_schedule_cf(
  year_num       int           comment '年份',
  schedule_code  string        comment '档期编码',
  schedule_name  string        comment '档期名称',
  movie_cnt      int           comment '影片数',
  total_box_wan  decimal(18,2) comment '票房(万元)',
  avg_rate       decimal(4,2)  comment '平均评分',
  avg_seats      decimal(10,2) comment '场均人次',
  box_share      decimal(8,4)  comment '占当年票房比'
) comment '年×档期DWS'
stored as orc;

create table if not exists dws_year_genre_cf(
  year_num       int           comment '年份',
  genre_main     string        comment '主类型',
  movie_cnt      int           comment '影片数',
  total_box_wan  decimal(18,2) comment '票房(万元)',
  avg_rate       decimal(4,2)  comment '平均评分',
  box_share      decimal(8,4)  comment '占当年票房比'
) comment '年×类型DWS'
stored as orc;

create table if not exists dws_year_region_cf(
  year_num       int           comment '年份',
  is_domestic    int           comment '是否国产',
  movie_cnt      int           comment '影片数',
  total_box_wan  decimal(18,2) comment '票房(万元)',
  avg_rate       decimal(4,2)  comment '平均评分',
  box_share      decimal(8,4)  comment '占当年票房比'
) comment '年×国产进口DWS'
stored as orc;

create table if not exists dws_rate_box_band_cf(
  rating_band    string        comment '评分档',
  box_band       string        comment '票房档',
  movie_cnt      int           comment '影片数',
  total_box_wan  decimal(18,2) comment '票房合计(万元)',
  avg_rate       decimal(4,2)  comment '平均评分'
) comment '评分×票房交叉DWS'
stored as orc;

-- -------------------------------------------------------------
-- 五、ADS 应用层（7 张，直接对看板）
-- -------------------------------------------------------------

create table if not exists ads_year_trend_cf(
  year_num     int           comment '年份',
  total_box_yi decimal(12,4) comment '总票房(亿元)',
  audience_cnt bigint        comment '观影人次',
  avg_price    decimal(10,2) comment '平均票价',
  movie_cnt    int           comment '影片数',
  avg_rate     decimal(4,2)  comment '平均评分',
  cr4          decimal(8,4)  comment 'CR4',
  cr10         decimal(8,4)  comment 'CR10'
) comment '年度趋势ADS'
stored as orc;

create table if not exists ads_schedule_compare_cf(
  year_num      int           comment '年份',
  schedule_name string        comment '档期',
  box_yi        decimal(12,4) comment '票房(亿元)',
  rate          decimal(4,2)  comment '平均评分',
  movie_cnt     int           comment '影片数',
  box_share     decimal(8,4)  comment '档期票房占比',
  avg_seats     decimal(10,2) comment '场均人次'
) comment '档期对比ADS'
stored as orc;

create table if not exists ads_genre_market_cf(
  year_num   int           comment '年份',
  genre_main string        comment '主类型',
  box_yi     decimal(12,4) comment '票房(亿元)',
  share      decimal(8,4)  comment '类型票房占比',
  rate       decimal(4,2)  comment '平均评分',
  movie_cnt  int           comment '影片数'
) comment '类型市场ADS'
stored as orc;

create table if not exists ads_rate_box_scatter_cf(
  movie_name   string        comment '影片',
  release_year int           comment '年份',
  rate         decimal(4,1)  comment '评分',
  box_yi       decimal(12,4) comment '票房(亿元)',
  rating_band  string        comment '评分档',
  box_band     string        comment '票房档',
  quadrant     string        comment '兑现度象限'
) comment '票房-评分散点ADS'
stored as orc;

create table if not exists ads_region_structure_cf(
  year_num    int           comment '年份',
  is_domestic int           comment '是否国产',
  box_yi      decimal(12,4) comment '票房(亿元)',
  share       decimal(8,4)  comment '份额',
  rate        decimal(4,2)  comment '平均评分',
  movie_cnt   int           comment '影片数'
) comment '国产进口结构ADS'
stored as orc;

create table if not exists ads_concentration_cf(
  year_num    int           comment '年份',
  rank_in_year int          comment '年度排名',
  box_yi      decimal(12,4) comment '票房(亿元)',
  cum_share   decimal(8,4)  comment '累计票房占比',
  hhi         decimal(10,4) comment '赫芬达尔指数'
) comment '集中度帕累托ADS'
stored as orc;


create table if not exists ads_top_movie_cf(
  year_num      int           comment '年份',
  rank_in_year  int           comment '年度排名',
  movie_name    string        comment '影片名称',
  box_yi        decimal(12,4) comment '票房(亿元)',
  rate          decimal(4,1)  comment '豆瓣评分',
  schedule_name string        comment '档期'
) comment '年度Top20榜单ADS'
stored as orc;
-- 建表完成，执行 02-装载与计算_cf.sql
