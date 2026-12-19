# 映数大屏 · 工程说明

> 中国电影票房与口碑数据分析大屏（课程设计「项目十四」）
> 数据链路：Hive 数仓 `movie_dw_cf` → MySQL `movie_ads_cf`（七张 ADS 表）→ **Spring Boot 接口** → ECharts 前端
> **前后端完全分离，每张图一个文件，IDEA / VS Code 打开即可改。**

---

## 一、目录结构

```
D:\实训\映数\大屏\
├─ 启动大屏.bat                双击：起 Spring Boot 后端 + 打开浏览器
├─ 重新打包.bat                双击：改完 Java 代码后重新 mvn clean package
├─ 停止大屏.bat                双击：关掉 8000 端口上的后端
├─ 打开代码.bat                双击：用 VS Code 打开本工程
│
├─ server-java\                【后端】Spring Boot 3 / JdbcTemplate / JDK 17
│   ├─ pom.xml                 依赖（web + jdbc + mysql-connector-j）
│   ├─ README.md               后端单独说明（改法、打包、踩坑表）
│   ├─ target\yingshu-dash.jar  打包产物，双击 bat 直接跑这个
│   └─ src\main\
│       ├─ resources\application.yml   端口 8000、数据库账号、静态目录 ../web
│       └─ java\com\yingshu\dash\
│           ├─ DashApplication.java    启动类
│           ├─ config\WebConfig.java   CORS
│           ├─ dao\Dao.java            q() / count() / d() / round() 取数工具
│           └─ api\                   一个接口一个类（12 个）
│               ├─ HealthApi.java      /api/health
│               ├─ KpiApi.java         /api/kpi
│               ├─ TrendApi.java       /api/trend
│               ├─ ScheduleApi.java    /api/schedule
│               ├─ GenreApi.java       /api/genre
│               ├─ QuadrantApi.java    /api/quadrant
│               ├─ PointsApi.java      /api/pts
│               ├─ BandApi.java        /api/band
│               ├─ RegionApi.java      /api/region
│               ├─ ConcentrationApi.java /api/concentration
│               ├─ TopApi.java         /api/top
│               └─ SnapshotApi.java    /api/snapshot（把上面拼成一包）
│
└─ web\                        【前端】原生 HTML + ES Module + ECharts，被后端当静态目录发出去
    ├─ index.html              只有结构，没有一行 JS 逻辑
    ├─ echarts.min.js          本地库，断网可用
    ├─ css\
    │   ├─ base.css            主题变量（日/夜两套）、舞台、页头
    │   ├─ layout.css          左侧导航、首页整墙、面板切角
    │   └─ widgets.css         KPI 卡、控制按钮、跑马灯、toast
    └─ js\
        ├─ main.js             入口：取数 → 建组件 → 注册 6 屏 → 绑定按钮
        ├─ api.js              只负责 fetch
        ├─ utils.js            N()、配色对象、fullYears()、坐标轴统一样式
        ├─ core\
        │   ├─ stage.js        等比缩放、左侧导航、翻屏、轮播、时钟、#深链、单图放大
        │   ├─ registry.js     echarts 实例注册 / resize / 销毁
        │   ├─ exportPng.js    把当前屏合成 PNG 下载（写报告用）
        │   └─ theme.js        日/夜主题切换与记忆
        ├─ components\
        │   ├─ kpi.js          首页那条 KPI 指标带（数字滚动）
        │   ├─ overview.js     首页总览"整墙"：把 5 个板块缩成卡
        │   ├─ search.js       左栏搜影片（2306 部片名模糊匹配）
        │   ├─ ticker.js       底部跑马灯
        │   └─ yearSwitch.js   榜单年份按钮
        └─ charts\             一个板块里放 4—5 张图，图仍是一图一文件
            ├─ p1_market.js    市场大盘
            ├─ p2_price.js
            ├─ p3_schedule.js  档期与类型
            ├─ p4_genre.js
            ├─ p5_rating.js    口碑与分档
            ├─ p6_band.js
            ├─ p7_region.js    结构与集中
            ├─ p8_concentration.js
            ├─ p9_top_schedule.js  头部与榜单
            └─ p10_ranking.js
```

**为什么只剩一套后端**：原先 Python/Flask 版（`server\`）已删除，接口、字段、数值口径全部由 Spring Boot 版接替，验证过 12 个接口与旧版逐字段一致（含 262 KB 快照），前端因此一行没改。

---

## 二、启动与打包

| 操作 | 怎么做 | 底层命令 |
|---|---|---|
| 启动 | 双击 `启动大屏.bat` | `java -jar target\yingshu-dash.jar`（在 `server-java` 里执行） |
| 首次启动 | 同上，脚本发现没有 jar 会自动先打包 | `mvn -q -DskipTests clean package` |
| 改了 Java 代码 | 先 `停止大屏.bat`，再双击 `重新打包.bat`，最后 `启动大屏.bat` | 同左 |
| 停止 | 双击 `停止大屏.bat` | 按 8000 端口找进程结束 |

- JDK：`D:\jdk`（17），Maven：`D:\maven\apache-maven-3.9.9`，本地仓库 `D:\maven\repo`，镜像阿里云。
- **必须在 `server-java` 目录下启动**：`application.yml` 里 `yingshu.web-dir: ../web` 是相对路径，换个目录启动会 404。
- 打包前一定要先停服务，否则 jar 被 JVM 占着，会报 `Unable to rename ...jar` 并产出残缺包。

---

## 三、交互功能（页头右上角五个按钮）

| 按钮 | 作用 | 实现位置 |
|---|---|---|
| ⟳ 刷新 | 不刷页面重新拉 `/api/snapshot`，KPI 与当前屏重绘，页脚更新时刻 | `main.js` → `bindControls()` |
| ⤓ 导出 | 把当前屏（含总览页的 5 张卡）合成 2 倍分辨率 PNG 下载，文件名带屏名与时间，可直接贴报告/PPT | `core/exportPng.js` |
| ◐ 夜间 / ☀ 日间 | 深蓝科技风 ↔ 浅色卡片风，选择存 localStorage，下次自动恢复（登录页也有同一个按钮，共用 `yingshu.theme`） | `core/theme.js` + `css/base.css` 的 CSS 变量 |
| ▶ 轮播 | 每 12 秒自动翻屏（只在总览与 01—05 五个业务板块之间循环），适合答辩时挂机演示 | `core/stage.js` → `setAutoplay()` |
| ⛶ 全屏 | 进入浏览器全屏，去掉地址栏 | `core/stage.js` → `toggleFullscreen()` |

其他交互：
- **左栏搜影片**：输片名（如「哪吒」）→ 下拉列出同名片 + 年份/评分/票房，回车直接跳到「头部与榜单」并把榜单切到那一年；
- **点面板标题 = 单图放大**：整块图铺满内容区，答辩讲某一张图很省事，再点一次或 `Esc` 还原；
- **点首页卡片**进对应板块；左侧导航点选切屏；键盘 `←` `→` 或空格翻页、数字键 `0`—`7` 直达；
- **首页那面墙只放 01—05 五个业务板块**（3 + 2 排布）。数据运维（第 6 屏）与结论与建议（第 7 屏）不进总览墙，答辩被追问调度和结论时从左侧目录点第 06、07 项、或直接按 `6` `7` 调出；自动轮播也只在总览与 5 个业务板块之间循环，不会自己翻到运维屏；
- 榜单右上角年份按钮切年份，控制台 `__dash.show(3)` 直接跳屏；
- 地址栏会同步成 `#3` 这样的锚点，刷新或把链接发给别人都会停在同一屏。

**主题是怎么做到图表也跟着变的**：`utils.js` 里导出的 `AXIS` / `PALETTE` 是可变对象，
`theme.js` 切换时就地改写它们的字段，然后 `disposeAll()` 销毁旧图表、`reset()` 按新配色重画。
所以新增图表只要用 `AXIS.color`、`PALETTE[i]`，不用为日间模式单独写一套。

---

## 四、怎么改（三种最常见的需求）

### 1. 改某个图表的样式

找到对应的 `web\js\charts\pX_xxx.js`，里面只有一个 `export function render(D)`，
`D` 就是接口返回的整包数据。例如把 P5 散点的点调大：

```js
// web/js/charts/p5_rating.js
symbolSize: 5,     →   symbolSize: 8,
```

存盘、刷新浏览器即可，不用重启后端。

### 2. 改 SQL 口径

找到对应的 `server-java\src\main\java\com\yingshu\dash\api\XxxApi.java`，SQL 就写在 `build()` 里。
例如把"高票房"门槛从 5 亿改成 10 亿：

```java
// .../api/QuadrantApi.java
sum(case when box_yi >= 5 then 1 else 0 end) high
                       ↓
sum(case when box_yi >= 10 then 1 else 0 end) high
```

改完要重新打包再启动（`停止大屏.bat` → `重新打包.bat` → `启动大屏.bat`）。
改 SQL **只改 `build()` 这一处**，单个接口和整包 `/api/snapshot` 同时生效。

### 3. 加一个板块（第 6 块屏）

1. `web\index.html`：照 `#S4` 复制一段 `<section class="screen" id="S6">`，里面用 `<div class="grid g2">`（两列）或 `g3`（三列）包住若干 `.panel`，每个 panel 里一个 `<div class="chart" id="c11a" style="height:392px">`；
2. `web\js\charts\p11_xxx.js`：照 `p2_price.js` 的结构写 `export function render(D)`，内部对 `c11a` 调 `mk("c11a").setOption(...)`；
3. `web\js\main.js`：`import { render as p11 } from "./charts/p11_xxx.js";`，并在 `RENDERERS` **数组末尾**加一项 `(D) => { p11(D); }`（下标 = 屏的顺序，第 0 项是总览）；
4. `web\js\core\stage.js`：在 `PAGES` 数组末尾加 `"新板块名"`。

首页会自动多出一张卡——`components/overview.js` 是遍历 `.screen` 生成的，不用手写预览图；
只有卡片右上角那句关键数字要在 `statFor()` 里补一个 `case 6`。
卡片大小在 `css/layout.css` 的 `.card:nth-child(...)` 里改（现在是 3 张 2 列 + 2 张 3 列的错落排布）。

**面板高度**：一个板块 880px 高、两行的话，每行约 435px，`.chart` 写 `392px` 正好。

**口径提醒**：`utils.js` 的 `fullYears()` 会剔除"当年"这个不完整年度（例如 2026 只入库了小半年），
趋势类、份额类、集中度类的图都用它过滤，否则最后一年会画成假摔。

### 4. 加一个新接口

在 `api\` 下照 `BandApi.java` 复制一份，改类名、`@GetMapping("/api/xxx")` 和 SQL；
它同样只提供 `build()` 给 `SnapshotApi` 复用，需要塞进整包就在 `SnapshotApi` 里加一行。

---

## 五、后端接口清单

| 路由 | 类文件 | 数据来源表 |
|---|---|---|
| `/api/health` | `api/HealthApi.java` | `ads_rate_box_scatter_cf` |
| `/api/kpi` | `api/KpiApi.java` | `ads_year_trend_cf` 等 |
| `/api/trend` | `api/TrendApi.java` | `ads_year_trend_cf` |
| `/api/schedule` | `api/ScheduleApi.java` | `ads_schedule_compare_cf` |
| `/api/genre` | `api/GenreApi.java` | `ads_genre_market_cf` |
| `/api/quadrant` | `api/QuadrantApi.java` | `ads_rate_box_scatter_cf` |
| `/api/pts` | `api/PointsApi.java` | `ads_rate_box_scatter_cf` |
| `/api/band` | `api/BandApi.java` | `ads_rate_box_scatter_cf` |
| `/api/region` | `api/RegionApi.java` | `ads_region_structure_cf` |
| `/api/concentration` | `api/ConcentrationApi.java` | `ads_concentration_cf` |
| `/api/top` | `api/TopApi.java` | `ads_top_movie_cf` |
| `/api/snapshot` | `api/SnapshotApi.java` | 以上全部（一次返回 262 KB） |

查一下是否活着：浏览器打开 `http://127.0.0.1:8000/api/health`，应返回
`{"ok":true,"rows":2306,"db":"movie_ads_cf"}`。

---

## 六、用 IDEA / VS Code 打开

### IntelliJ IDEA（改后端）

1. `File → Open`，选 `D:\实训\映数\大屏\server-java`（选有 `pom.xml` 的那层），等 Maven 下载完；
2. 打开 `DashApplication.java`，点左边的绿三角运行；
3. **运行配置里把 Working directory 改成 `D:\实训\映数\大屏\server-java`**，否则 `../web` 找不到，页面 404；
4. 断点打在 `api\*.java` 的 `build()` 里，访问对应接口就能停住。

### VS Code（改前端）

1. 双击 `打开代码.bat`（打开的是大屏根目录）；
2. 前端改完直接刷浏览器，不用重启后端。

> 注意：前端用了 ES Module，**必须通过 http 访问**（`http://127.0.0.1:8000`），
> 直接双击 `index.html` 用 `file://` 打开会被浏览器的同源策略拦掉，报 `Failed to fetch`。

---

## 七、排错

| 现象 | 原因 | 处理 |
|---|---|---|
| 全屏红字"后端未启动" | 8000 端口没起 | 双击 `启动大屏.bat`，看弹出的后端窗口报错 |
| 某屏空白，F12 有红字 | 那个 `pX_*.js` 里字段名或语法错 | 按报错行号改对应文件 |
| 页面白屏且无报错 | `main.js` 的 import 路径写错 | 检查 `js/` 下文件名大小写 |
| 接口 500 | SQL 或字段名与库不一致 | 看后端控制台堆栈，多半是 ADS 表没灌数 |
| 页面 404 / 静态资源全丢 | 启动目录不是 `server-java` | 回到 `server-java` 里 `java -jar target\yingshu-dash.jar` |
| `Unable to rename ...jar` | 打包时服务还开着 | 先 `停止大屏.bat` 再打包 |
| 图表挤在一起 | 容器高度不够 | 改 `index.html` 里该 `.chart` 的 `style="height:…px"` |

演示前确认：虚拟机 `YOUR_VM_IP` 开机、`movie_ads_cf` 七张表有数、`/api/health` 返回 `ok:true`。
