# 映数大屏 · Spring Boot 后端

> 全站唯一后端。前端 `..\web\` 由它当静态目录一起发出去，浏览器打开 `http://127.0.0.1:8000` 就是大屏。
> 12 个接口曾与早先的 Flask 版逐字段对比过，输出完全一致，之后 Flask 版已删除。

---

## 一、它是什么

| 项 | 说明 |
|---|---|
| 框架 | Spring Boot 3.2.10（内嵌 Tomcat） |
| JDK | 17（本机 `D:\jdk`） |
| 取数 | `JdbcTemplate` 直接跑 SQL，不引 ORM、不写 XML |
| 端口 | 8000（全站唯一后端） |
| 静态资源 | 直接把 `../web` 当静态目录发出去；`/` 先跳 `login.html`，登录后才进 `index.html` |
| 数据库 | MySQL `YOUR_VM_IP:3306/movie_ads_cf`，只读账号 `movieread / YOUR_DB_PASSWORD` |

---

## 二、目录

```
server-java\
├─ pom.xml                         依赖（web + jdbc + mysql-connector-j）
├─ 启动用 → ..\启动大屏.bat        双击：打包（缺 jar 时）+ 起服务 + 开浏览器
├─ 打包用 → ..\重新打包.bat        改完代码双击它，再重启
└─ src\main\
    ├─ java\com\yingshu\dash\
    │   ├─ DashApplication.java     启动类
    │   ├─ config\WebConfig.java    跨域（前端换端口也能调）
    │   ├─ dao\Dao.java             取数工具：q() / count() / d() / round()
    │   └─ api\                     一个接口一个类，类里既有 build() 也有 @GetMapping
    │       ├─ LoginEntry.java      /                    根路径跳登录页
    │       ├─ LoginApi.java        /api/login /api/session  账号校验与令牌
    │       ├─ HealthApi.java       /api/health          连通性自检
    │       ├─ KpiApi.java          /api/kpi             首页指标带
    │       ├─ TrendApi.java        /api/trend           年度趋势
    │       ├─ ScheduleApi.java     /api/schedule        档期结构
    │       ├─ GenreApi.java        /api/genre           类型市场
    │       ├─ QuadrantApi.java     /api/quadrant        口碑六象限
    │       ├─ PointsApi.java       /api/pts             2454 部散点
    │       ├─ BandApi.java         /api/band            评分档 × 票房档
    │       ├─ RegionApi.java       /api/region          国产 / 进口
    │       ├─ ConcentrationApi.java /api/concentration   洛伦兹 + HHI
    │       ├─ TopApi.java          /api/top             年度榜单
    │       ├─ MovieApi.java        /api/movies          影片检索 + /export 明细导出（见第四节）
    │       ├─ OpsApi.java          /api/ops/status      数据运维：表行数 + Azkaban 执行 + 节点耗时（见第五节）
    │       └─ SnapshotApi.java     /api/snapshot        整包（拼上面 10 个 build）
    └─ resources\application.yml    端口、数据源、前端目录
```

**为什么每个 Api 类都有 `build()`**：`SnapshotApi` 要复用同样的取数逻辑拼整包，避免第二份 SQL。

---

## 三、怎么跑

**日常**：双击 `..\启动大屏.bat`，浏览器自动开 `http://127.0.0.1:8000`。
**改完代码**：双击 `..\重新打包.bat` → 关掉后端窗口 → 再双击启动。
**停服务**：双击 `..\停止大屏.bat`（按 8000 端口找进程）。

命令行等价操作（想贴进终端或写进笔记时用）：

```bat
set JAVA_HOME=D:\jdk
cd /d D:\实训\映数\大屏\server-java
D:\maven\apache-maven-3.9.9\bin\mvn.cmd clean package -DskipTests
D:\jdk\bin\java.exe -jar target\yingshu-dash.jar
```

> **注意 `cd` 到 `server-java` 再启动**：`application.yml` 里 `yingshu.web-dir: ../web` 是相对工作目录的，
> 在别的目录起 jar 会 404（前端目录找不到）。要么 `cd` 进来，要么把 `web-dir` 改成绝对路径。

---

## 四、登录与鉴权（`LoginApi.java` / `LoginEntry.java`）

演示账号：`cf / 123456`（管理员）、`demo / 123456`（只读）。

链路是这样闭环的：打开 `http://127.0.0.1:8000/` → `LoginEntry` 302 到 `login.html` → 表单 POST `/api/login` → 后端比对账号表、签发 32 位令牌 → 前端把令牌写进 `sessionStorage`（勾“记住账号”则进 `localStorage`）→ 跳 `index.html` → `index.html` 的 `<head>` 里那段同步脚本先查令牌，没有就 `location.replace` 回登录页。页头右上角的 `⏻ cf` 是退出按钮，点了清令牌回登录页。

`GET /api/session` 带 `X-Token` 头可以校验令牌是否还有效，用于以后接拦截器。

**这是演示级实现，三点要如实说明**：账号表写死在 `LoginApi` 的静态块里；令牌只存在后端内存，重启即全部失效；除登录本身外，其余 `/api/**` 没有做强制校验（图表接口仍是开放的），因为给十几个已有接口统一加拦截器会牵动前端的全部 fetch。课程设计要的是“登录链路完整可演示”，不是生产级安全。

---
## 五、影片检索（`MovieApi.java`）

大屏侧栏搜索框（点它、按 `/` 或 `Ctrl+K`）打开检索浮层，靠三个接口支撑，数据来自 MySQL 的**影片明细表**
`movie_ads_cf.dim_movie_cf`（3523 行，粒度是「年度榜单的一条记录」，带片名、榜单年、上映年、档期、类型、评分、票房、观影人次、年度排名、主演、导演）。

| 接口 | 参数 | 作用 |
|---|---|---|
| `GET /api/movies` | `kw` 片名 / 主演 / 导演关键词、`year`（上映年）、`genre`、`period` 任选组合；`sort=box\|rate`；`limit`≤100 | 检索影片列表，一部片一条，票房是总票房 |
| `GET /api/movies/filters` | 无 | 返回可选值：上映年（到今年为止）、按片数排的类型、6 类档期 |
| `GET /api/movies/{movieId}` | 路径参数 = `movie_id`（不是自增 id） | 单片详情：总票房、重映票房、上榜批次明细、象限、评分档、票房档、同年同档期均值、倍数、主演、导演 |
| `GET /api/movies/export` | 同 `kw` / `year` / `genre` / `period` | 导出 CSV（UTF-8 BOM，Excel 双击不乱码）。字段：片名、上映年、上映日期、档期、主类型、评分、总票房、首映、重映、人次、年度排名、主演、导演；按 `movie_id` 聚合成一部片一行 |

`kw` 同时 like `movie_name`、`actors`、`director` 三列，所以「吴京」出 24 部、「张艺谋」出 8 部、「沈腾」出 25 部、「肖战」出 3 部；前端在命中的不是片名时，结果行会补一个「主演 吴京」/「导演 张艺谋」小标签说明为什么它被搜出来。

详情接口多出来的几个数是**算出来的**，不是表里存的：`peerAvg`（同年同档期平均票房）、`vsPeer`（首映批次 / 均值）、
`beatPct`（首映批次票房超过同年多少比例的影片），用来支撑浮层右侧那条"和同期比"的对比条。

口碑档、票房档、六象限也在 `MovieApi` 里就地算，**基数用首映批次的票房**（`max_box`），不用总票房。曾经是去 `ads_rate_box_scatter_cf` 按「片名 + 上映年」捞一行，可同一部片上映年相同、榜次却有好几条（《长空之王》2023 榜 8.50 亿 + 2022 榜 0.01 亿），捞到的可能是那 0.01 亿，于是 8.55 亿的片被标成「低票房」「票房档 亿元以下」。改成按首映批次算之后是「低口碑高票房 / 票房档 5-10 亿」，与散点图的判定规则完全一致。

顺带一句：散点图里《长空之王》确实有三个点（8.50 / 0.04 / 0.01），因为那张图是「年度榜记录」粒度；详情卡讲的是「这一部电影」，所以只看首映那一批。为了让散点图别被这些重复点干扰，`/api/pts` 多返回一个 `isMain` 标记（是否首映批次，按「片名 + 上映年」取票房最大那条），前端把非首映点画成 2px、透明度 0.28 的底色点、不进图例——2,454 条记录一条不少，但读图时看到的是 2,166 部影片。

`dim_movie_cf` 的自增 `id` 当主键、`movie_id` 只建普通索引——DWD 里 `movie_id` 有 369 个重复值，最初拿它当主键只灌进 3121 行。反过来说，正因为这样，`movie_id` 天然就是「一部片」的主键。

**两条口径，别混。**
*存储*是「年度榜单的一条记录」：3523 条，和 DWD 行数、和 `ads_top_movie_cf` 完全一致（《长津湖》2021 榜 57.72 亿 + 2022 榜 0.03 亿）。年度趋势、年度榜单、档期结构这些图全走这条口径，不能合并——`list_year != release_year` 的 562 行是跨年票房，合并会把 2023 年大盘的 7.43 亿（《阿凡达：水之道》）挪进 2022 年。
*检索展示*是「一部片一条、票房取总」：按 `movie_id` 汇总（3121 部），票房是各榜次之和，也就是观众认知里的总票房——《长津湖》57.75 亿、《哪吒之魔童降世》50.36 亿（50.04 + 0.32）、《疯狂动物城2》45.95 亿（40.21 + 5.73）。重映部分单列成 `reBox`，列表在总票房下写「含重映 0.32 亿」，详情把每个上榜批次摊开。

按 `movie_id` 而不是按片名折叠，是因为同名不同 id 的重拍片全库只有 3 组，按片名会误并；同 id 多行一定是首映 / 重映 / 跨年。主批次用 `substring_index(group_concat(id order by box_yuan desc), ',', 1)` 取票房最大的那条，它提供片名、档期、评分、首映年排名这些每批相同的属性。

> 踩过的坑：列表最初用 `max(box)` 算票房、`max(id)` 取 id，两者不是同一行，点进详情落到重映那条小记录上（《长津湖》显示 0.03 亿、人次 0.00 亿）。中间还试过按「片名 + 上映年」合并，数字对但把跨年批次并进同一年，年度趋势失真——所以现在合并只发生在检索接口里，SQL 层不动。集群是 MySQL 5.7，没有窗口函数和 CTE，只能用派生表 + `group_concat`。

票房接口返回的是**亿元**、人次返回的是**人**；前端不足 0.01 亿的换成万元、不足 1 亿人次的换成万人次，避免小批次显示成「0.00 亿」。

---

## 六、数据运维（`OpsApi.java`）

`GET /api/ops/status` 一次返回四块，前端第 6 屏（数据运维）直接吃这四块：

| 字段 | 内容 |
|---|---|
| `tables` | 8 张表的实时 `count(1)`（`dim_movie_cf` + 7 张 ADS）；单表查失败给 -1，前端显示「—」而不是整页报错 |
| `runs` | 最近 5 次 Azkaban 执行：`exec_id` / `version` / `flow` / `status` / 状态中文 / 起止时间 / 秒数 |
| `nodes` | 最近一次**成功**执行里各节点耗时（按秒倒序），供条形图与四层链路图用 |
| `counts` | 数据体检：记录数、唯一影片、有评分、有主演、榜单年数、总票房 |

一次请求跨两个库：业务表在 `movie_ads_cf`，调度元数据在 `azkaban_cf` 的 `execution_flows` / `execution_jobs` / `projects`。只读账号 `movieread` 单独授了这三张表的读权限，其余调度表读不到。

实测（exec 39）：8 张表行数 3,523 / 12 / 82 / 253 / **2,454** / 24 / 3,523 / 240；最近 5 次执行 196 s（#39）、#38（挂起导致 5,729 s）、403 s（#37）、120 s、123 s；13 个有效节点累计 335 秒、墙钟 196 秒，**并行度 1.71×**。

`counts` 里的 `ratedBoxPct` 是评分的**票房口径**覆盖率（有评分影片的票房 ÷ 全库票房，当前 97.8%），与行数口径（2,454 / 3,523 = 69.7%）一起返回：行数口径会被上千部小片拉低，看板上主展示票房口径。

> 状态码沿用 Azkaban：50 成功、70 失败、60 终止，其余为运行中/排队中各阶段。

---

## 七、改法

### 1. 改某个接口的 SQL

找到对应的 `api\XxxApi.java`，`build()` 里就是 SQL 文本块，改完重新打包即可。
例如把「高票房」门槛从 5 亿改成 10 亿：

```java
// QuadrantApi.java
sum(case when box_yi >= 5 then 1 else 0 end) high
                    ↓
sum(case when box_yi >= 10 then 1 else 0 end) high
```

### 2. 加一个新接口

1. `api\NewApi.java`：写 `build()` + `@GetMapping("/api/new")`；
2. 想在 `/api/snapshot` 里也带上，就在 `SnapshotApi` 构造里注入它、`build()` 里加一行 `m.put("new", newApi.build())`。

### 3. 换数据库 / 换端口

只改 `resources\application.yml`：

```yaml
server:
  port: 8000
spring:
  datasource:
    url: jdbc:mysql://YOUR_VM_IP:3306/movie_ads_cf?...
```

---

## 八、和已删除的 Flask 版（留个记录）

最早的 Flask 版在 `..\server\`，已按"只留能用的"要求删除，现在的启动脚本、前端、接口全部指向本工程。
当初的校验方式：Flask 起 8001、Spring Boot 起 8000，逐字段比对（键集合必须一致、数字按 1e-6 比、字符串全等），
结果 **12 个接口全部一致**，含 262 KB 的 `/api/snapshot`。所以这次是等价替换，不是另写一套口径。

---

## 九、踩过的坑（换机器时照着看）

| 现象 | 原因 | 处理 |
|---|---|---|
| `mvn` 找不到 | 本机没装 Maven | 已装在 `D:\maven\apache-maven-3.9.9`，settings.xml 配了阿里云镜像、本地仓库在 `D:\maven\repo` |
| 打包报 `Unable to rename ... jar` | 旧进程还占着 jar | 先 `停止大屏.bat` 再打包 |
| 打开页面 404 | 工作目录不对，`../web` 没解析到 | `cd` 到 `server-java` 再 `java -jar` |
| 接口 500，日志 `Public Key Retrieval` | MySQL 8 认证方式 | URL 已带 `allowPublicKeyRetrieval=true` |
| 数字差 0.1（如 36.5 / 36.6） | Java 的 `Math.round` 与 Python `round` 半位规则不同 | `Dao.round()` 用 `new BigDecimal(v).setScale(s, HALF_EVEN)` |
