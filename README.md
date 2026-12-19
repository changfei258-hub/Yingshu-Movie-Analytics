# 映数 · 中国电影票房与口碑数据分析平台

> 大数据课程设计「项目十四」：把猫眼年度票房榜与豆瓣影片属性合成一套口径，走通
> **采集 → Hive 四层数仓 → Azkaban 调度 → 回流 MySQL → Spring Boot 接口 → ECharts 八屏大屏** 的完整链路。

![大屏首页](docs/screenshots/00.png)

| 市场大盘 | 档期与类型 |
| --- | --- |
| ![市场大盘](docs/screenshots/01.png) | ![档期与类型](docs/screenshots/02.png) |
| **口碑与分档** | **结构与集中** |
| ![口碑与分档](docs/screenshots/03.png) | ![结构与集中](docs/screenshots/04.png) |

## 一、项目简介

- **数据源**
  - 猫眼年度票房榜（2015—2026，12 个年度榜，3,523 条记录、3,121 部影片，累计 5,469.4 亿元）
  - 豆瓣影片属性（30,871 行 × 16 列：评分、类型、出品地区、主演、导演等；有评分 2,454 部）
  - 两源无公共主键，按「归一化片名 + 年度」关联；补充采集了 2,348 部影片的主演/导演（占 66.6%）
- **数仓分层（Hive，库名 `movie_dw_cf`，20 张表全部带 `_cf` 后缀）**
  - `ODS` 贴源层 3 张外部表 → `DWD` 明细层 1 张 23 字段宽表（ORC，3,523 行）→ `DWS` 汇总层 5 张表 → `ADS` 应用层 7 张表；另设 4 张 `DIM` 维表
  - 关键指标：CR4 / CR10、档期结构、类型市场、评分—票房散点、国产/进口结构、洛伦兹曲线与 HHI、年度 Top20
- **调度**：Azkaban flow 2.0，13 个 Hive 作业 + 2 个 noop 收口节点，并行宽度 2，实测 252 秒（4 分 12 秒）跑完
- **服务层**：MySQL `movie_ads_cf`（7 张 ADS 表 + 3,523 行 `dim_movie_cf` 明细表）→ Spring Boot 3（端口 8000，16 个只读接口）→ 原生 HTML + ECharts 八屏大屏（总览 / 市场大盘 / 档期与类型 / 口碑与分档 / 结构与集中 / 头部与榜单 / 数据运维 / 结论与建议），支持检索、影片对比台、明细导出 CSV、A4 图文报告、昼夜主题切换

## 二、仓库结构

```
Yingshu-Movie-Analytics/
├─ dashboard/                   可视化大屏（前后端）
│  ├─ web/                      前端：原生 HTML + ES Module + ECharts（本地库，断网可用）
│  ├─ server-java/              Spring Boot 3 + JdbcTemplate（16 个接口，一个接口一个类）
│  ├─ _tool/                    开发辅助：Puppeteer 截图脚本（需自行 npm install）
│  ├─ 启动大屏.bat / 重新打包.bat 等
│  └─ README.md                 大屏详细说明
├─ sql/                         离线数仓
│  ├─ 01-建库建表_cf.sql        建库、ODS/DIM/DWD/DWS/ADS 全部建表语句
│  ├─ 02-装载与计算_cf.sql      装载与计算（DWD / DWS / ADS）
│  ├─ 02b-集中度_cf.sql         集中度（HHI / CR4 / CR10）计算
│  ├─ 03-上传并导入.sh / 04-sqoop_export.sh / 05-mysql_ads_cf.sql / 06-check.sh
│  ├─ prepare_ods_cf.py         本地 CSV 整理为 ODS 就绪文件
│  ├─ build_flow_pkg.py         生成 Azkaban 调度包
│  ├─ azkaban_movie_dw_cf_v4/   最终版 Azkaban 工程（basic.flow + run_sql.sh + 13 个 SQL）
│  └─ ods_ready/                ODS 就绪 CSV
├─ scripts/                     数据预览与口径核对脚本
├─ data/                        CSV 派生数据（票房榜 / 豆瓣属性 / 票房口碑宽表）
├─ docs/                        课程设计报告、汇报 PPT、大屏截图
└─ README.md
```

## 三、快速开始（大屏）

### 1. 准备 MySQL

执行 `sql/05-mysql_ads_cf.sql` 建结果库 `movie_ads_cf` 与只读账号（脚本里的 `YOUR_PASSWORD` 请换成自己的密码），
并确保 7 张 ADS 表与 `dim_movie_cf` 明细表已灌好数据（数据链路见下文）。

### 2. 配置数据库连接

`dashboard/server-java/src/main/resources/application.yml` 使用环境变量注入：

```yaml
spring:
  datasource:
    url: jdbc:mysql://${DB_HOST:127.0.0.1}:${DB_PORT:3306}/movie_ads_cf?...
    username: ${DB_USER:movieread}
    password: ${DB_PASSWORD:}
```

启动前设置 `DB_HOST`、`DB_PORT`、`DB_USER`、`DB_PASSWORD` 即可（也可以直接把 `${...}` 改成实际值）。

### 3. 启动

```bash
cd dashboard/server-java
mvn clean package -DskipTests
java -jar target/yingshu-dash.jar
# 浏览器打开 http://127.0.0.1:8000
```

Windows 也可以直接双击 `dashboard/启动大屏.bat`（脚本内默认 JDK、Maven 路径在 `D:\jdk`、`D:\maven`，按实际环境修改）。
演示账号：`cf / 123456`（管理员）、`demo / 123456`（访客只读）。

## 四、离线数仓复现要点

1. 用 `sql/01-建库建表_cf.sql` 在 Hive 建库 `movie_dw_cf` 及 20 张表；
2. 用 `scripts/` 与 `sql/prepare_ods_cf.py` 整理本地 CSV，`sql/03-上传并导入.sh` 上传 HDFS 并装载 ODS；
3. 打包 Azkaban 工程：`python sql/build_flow_pkg.py`（或直接上传 `sql/azkaban_movie_dw_cf_v4.zip`），
   修改 `run_sql.sh` 中的 Hive 路径与 `YOUR_VM_IP` 等占位符；
4. 运行 `dwd_movie_detail` → 5 张 DWS（两两并行）→ `dws_done` → 7 张 ADS → `final`；
5. 回流 MySQL：Hive `insert overwrite directory` 导出 CSV → `hdfs dfs -getmerge` → `load data local infile`；
6. 启动大屏服务。

> 说明：仓库中的脚本、配置已脱敏，内网地址统一写作 `YOUR_VM_IP`，口令写作 `YOUR_PASSWORD` / `YOUR_DB_PASSWORD`，使用前请替换。
> 69 MB 的原始豆瓣抓取文件 `douban_movie_info.csv` 未随仓库提交，`data/` 与 `sql/ods_ready/` 已保留清洗后的核心数据。

## 五、技术栈

| 层次 | 技术 |
| --- | --- |
| 存储与计算 | Hadoop HDFS、Hive（4 层数仓，ORC/TextFile，窗口函数、mapjoin） |
| 调度 | Azkaban 2.0（flow 2.0 basic.flow，command job + noop 收口） |
| 结果库 | MySQL 5.7（`movie_ads_cf`，只读账号 `movieread`） |
| 后端 | Spring Boot 3.2、JdbcTemplate、Maven、JDK 17（端口 8000） |
| 前端 | 原生 HTML/CSS/ES Module、ECharts、ECharts-GL、Three.js |

## 六、文档

- `docs/映数-中国电影票房与口碑数据分析平台-课程设计.docx` — 课程设计报告
- `docs/映数-中国电影票房与口碑数据分析平台-汇报.pptx` — 答辩汇报 PPT
- `docs/screenshots/` — 八屏大屏实屏截图