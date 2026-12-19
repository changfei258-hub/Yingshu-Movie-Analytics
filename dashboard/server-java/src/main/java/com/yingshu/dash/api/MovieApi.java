package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 影片检索与详情
 *
 * GET /api/movies            按片名 / 演员 / 导演 / 上映年 / 类型 / 档期 任意组合筛片
 * GET /api/movies/filters    上映年、主类型、档期三个下拉的候选值
 * GET /api/movies/{movieId}  单片详情：基础属性 + 六象限 + 与同年同档期均值对比 + 各批次票房
 *
 * 数据源：movie_ads_cf.dim_movie_cf（3,523 条年度榜记录，由 Hive DWD 导出）
 *        movie_ads_cf.ads_rate_box_scatter_cf（2,306 部的口碑票房象限）
 *
 * 两条口径要分清楚：
 *   表面存储 = 年度榜的一条记录。同一部片首映、重映、跨年会在不同年度榜各占一行
 *     （《长津湖》2021 榜 57.72 亿 + 2022 榜 0.03 亿；《哪吒之魔童降世》50.04 + 0.32）。
 *   检索展示 = 一部片一条，票房取该片所有榜次的合计，也就是观众认知里的「总票房」
 *     （《长津湖》57.75 亿、《哪吒之魔童降世》50.36 亿、《疯狂动物城2》45.95 亿），
 *     重映部分单列出来，不混在首映里。
 *   按 movie_id 折叠而不是按片名：movie_id 相同才是同一部片（重映、跨年），
 *     重拍片（同名不同 id，全库只有 3 组）不会被并到一起。
 *   年度趋势、年度榜单那几张图仍然走年度榜记录口径，不参与这里的合并。
 */
@RestController
public class MovieApi {

    private final Dao dao;

    public MovieApi(Dao dao) {
        this.dao = dao;
    }

    /**
     * 导出当前筛选条件下的影片明细 CSV（Excel 直接双击能开：带 UTF-8 BOM）
     * 导出的是检索口径——一部片一条、票房是总票房，与页面看到的完全一致。
     */
    @GetMapping("/api/movies/export")
    public ResponseEntity<byte[]> export(@RequestParam(required = false) String kw,
                                         @RequestParam(required = false) Integer year,
                                         @RequestParam(required = false) String genre,
                                         @RequestParam(required = false) String period) {
        StringBuilder where = new StringBuilder(" where 1 = 1");
        List<Object> args = new ArrayList<>();
        if (kw != null && !kw.isBlank()) {
            where.append(" and (movie_name like ? or actors like ? or director like ?)");
            args.add("%" + kw.trim() + "%");
            args.add("%" + kw.trim() + "%");
            args.add("%" + kw.trim() + "%");
        }
        if (year != null && year > 0) {
            where.append(" and release_year = ?");
            args.add(year);
        }
        if (genre != null && !genre.isBlank() && !"全部".equals(genre)) {
            where.append(" and (genre_all like ? or genre_main like ?)");
            args.add("%" + genre.trim() + "%");
            args.add("%" + genre.trim() + "%");
        }
        if (period != null && !period.isBlank() && !"全部".equals(period)) {
            where.append(" and schedule_name = ?");
            args.add(period.trim());
        }

        List<Map<String, Object>> rows = dao.q("""
                select m.movie_name, m.release_year, m.release_date, m.schedule_name, m.genre_main,
                       m.rate, m.rank_in_year, m.actors, m.director,
                       t.total_box, t.max_box, t.total_aud, t.batches
                from (
                    select movie_id, sum(box_yuan) total_box, sum(audience) total_aud,
                           max(box_yuan) max_box, count(1) batches,
                           substring_index(group_concat(id order by box_yuan desc), ',', 1) main_id
                    from dim_movie_cf""" + where + """
                    group by movie_id
                ) t
                join dim_movie_cf m on m.id = t.main_id
                order by t.total_box desc
                """, args.toArray());

        StringBuilder sb = new StringBuilder();
        sb.append("片名,上映年,上映日期,档期,主类型,豆瓣评分,总票房(亿),首映票房(亿),重映票房(亿),观影人次,年度排名,主演,导演\n");
        for (Map<String, Object> r : rows) {
            double total = Dao.d(r.get("total_box")) / 1e8;
            double main = Dao.d(r.get("max_box")) / 1e8;
            double rate = Dao.d(r.get("rate"));
            sb.append(csv(r.get("movie_name"))).append(',')
              .append(Dao.i(r.get("release_year")) == 0 ? "" : Dao.i(r.get("release_year"))).append(',')
              .append(csv(r.get("release_date"))).append(',')
              .append(csv(r.get("schedule_name"))).append(',')
              .append(csv(firstGenre(r.get("genre_main")))).append(',')
              .append(rate <= 0 ? "" : String.format("%.1f", rate)).append(',')
              .append(String.format("%.2f", total)).append(',')
              .append(String.format("%.2f", main)).append(',')
              .append(String.format("%.2f", total - main)).append(',')
              .append(Math.round(Dao.d(r.get("total_aud")))).append(',')
              .append(Dao.i(r.get("rank_in_year"))).append(',')
              .append(csv(r.get("actors"))).append(',')
              .append(csv(r.get("director"))).append('\n');
        }

        byte[] bom = {(byte) 0xEF, (byte) 0xBB, (byte) 0xBF};
        byte[] body = sb.toString().getBytes(StandardCharsets.UTF_8);
        byte[] out = new byte[bom.length + body.length];
        System.arraycopy(bom, 0, out, 0, bom.length);
        System.arraycopy(body, 0, out, bom.length, body.length);

        String fname = "ying_shu_movies_" + new java.text.SimpleDateFormat("yyyyMMdd_HHmm").format(new java.util.Date()) + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_TYPE, "text/csv; charset=UTF-8")
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + fname + "\"")
                .body(out);
    }

    /** CSV 单元格转义：有逗号、引号、换行就整体加引号，内部引号翻倍 */
    private static String csv(Object v) {
        if (v == null) return "";
        String s = String.valueOf(v).replace("\r", " ").replace("\n", " ");
        if (s.contains(",") || s.contains("\"") || s.contains(" ")) {
            return "\"" + s.replace("\"", "\"\"") + "\"";
        }
        return s;
    }

    /** 检索：所有条件都可选，空条件就退化成"按总票房排全量" */
    @GetMapping("/api/movies")
    public Map<String, Object> search(@RequestParam(required = false) String kw,
                                      @RequestParam(required = false) Integer year,
                                      @RequestParam(required = false) String genre,
                                      @RequestParam(required = false) String period,
                                      @RequestParam(required = false, defaultValue = "box") String sort,
                                      @RequestParam(required = false, defaultValue = "20") Integer limit) {

        StringBuilder where = new StringBuilder(" where 1 = 1");
        List<Object> args = new ArrayList<>();

        if (kw != null && !kw.isBlank()) {
            // 片名、主演、导演一起匹配：搜「吴京」也能出片，不用记片名
            where.append(" and (movie_name like ? or actors like ? or director like ?)");
            args.add("%" + kw.trim() + "%");
            args.add("%" + kw.trim() + "%");
            args.add("%" + kw.trim() + "%");
        }
        if (year != null && year > 0) {
            // 按上映年筛，不按榜单年：一部片只出一条，再用榜单年切就会把它的重映批次切出去
            where.append(" and release_year = ?");
            args.add(year);
        }
        if (genre != null && !genre.isBlank() && !"全部".equals(genre)) {
            // genre_all 是「剧情/喜剧/动画」这种全类型串，包含即命中，比只看主类型宽松
            where.append(" and (genre_all like ? or genre_main like ?)");
            args.add("%" + genre.trim() + "%");
            args.add("%" + genre.trim() + "%");
        }
        if (period != null && !period.isBlank() && !"全部".equals(period)) {
            where.append(" and schedule_name = ?");
            args.add(period.trim());
        }

        String order = "rate".equals(sort)
                ? " order by (m.rate is null), m.rate desc, t.total_box desc"
                : " order by t.total_box desc";

        int lim = Math.max(1, Math.min(limit == null ? 20 : limit, 100));

        long total = dao.count("""
                select count(1) from (select movie_id from dim_movie_cf"""
                + where + " group by movie_id) x", args.toArray());

        List<Object> pageArgs = new ArrayList<>(args);
        pageArgs.add(lim);
        // 先按 movie_id 汇总票房与人次，再用 group_concat 挑出票房最大的那一批次当代表行
        // （取名字、年份、档期、评分这些每批相同的属性，以及首映那一年的排名）
        List<Map<String, Object>> rows = dao.q("""
                select m.movie_id, m.movie_name, m.list_year, m.release_year, m.release_date,
                       m.schedule_name, m.genre_main, m.rate, m.rank_in_year, m.is_top10,
                       m.actors, m.director,
                       t.total_box, t.total_aud, t.max_box, t.batches
                from (
                    select movie_id,
                           sum(box_yuan) total_box,
                           sum(audience) total_aud,
                           max(box_yuan) max_box,
                           count(1)     batches,
                           substring_index(group_concat(id order by box_yuan desc), ',', 1) main_id
                    from dim_movie_cf""" + where + """
                    group by movie_id
                ) t
                join dim_movie_cf m on m.id = t.main_id""" + order + " limit ?",
                pageArgs.toArray());

        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> r : rows) {
            double totalBox = Dao.d(r.get("total_box"));
            double maxBox = Dao.d(r.get("max_box"));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", Dao.i(r.get("movie_id")));
            m.put("name", r.get("movie_name"));
            m.put("year", Dao.i(r.get("list_year")));
            m.put("releaseYear", Dao.i(r.get("release_year")));
            m.put("releaseDate", r.get("release_date"));
            m.put("genre", firstGenre(r.get("genre_main")));
            m.put("period", r.get("schedule_name"));
            double rate = Dao.d(r.get("rate"));
            m.put("rate", rate <= 0 ? null : Dao.round(rate, 1));
            m.put("box", Dao.round(totalBox / 100000000, 2));
            m.put("mainBox", Dao.round(maxBox / 100000000, 2));
            m.put("reBox", Dao.round((totalBox - maxBox) / 100000000, 2));
            m.put("batches", Dao.i(r.get("batches")));
            m.put("audience", Math.round(Dao.d(r.get("total_aud"))));
            m.put("rank", Dao.i(r.get("rank_in_year")));
            m.put("actors", r.get("actors"));
            m.put("director", r.get("director"));
            m.put("top10", Dao.i(r.get("is_top10")) == 1);
            items.add(m);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("total", total);
        out.put("items", items);
        return out;
    }

    /** 三个下拉的候选值：上映年倒序、类型按影片数、档期按票房 */
    @GetMapping("/api/movies/filters")
    public Map<String, Object> filters() {
        List<Map<String, Object>> years = dao.q("""
                select release_year y, count(distinct movie_id) c
                from dim_movie_cf
                where release_year is not null and release_year <= year(curdate())
                group by release_year order by release_year desc
                """);

        List<Map<String, Object>> genres = dao.q("""
                select trim(substring_index(genre_main, '，', 1)) g, count(1) c
                from dim_movie_cf
                where genre_main is not null and genre_main not in ('', '未知')
                group by g having c >= 20 order by c desc
                """);

        List<Map<String, Object>> periods = dao.q("""
                select schedule_name p, count(1) c
                from dim_movie_cf
                where schedule_name is not null and schedule_name <> '未知'
                group by schedule_name order by c desc
                """);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("years", years);
        out.put("genres", genres);
        out.put("periods", periods);
        return out;
    }

    /**
     * 上映建议：同档期 / 同类型的历史分布
     * GET /api/movies/stats?genre=动画&period=春节档&rate=7.5
     *   n        样本影片数（按 movie_id 聚合，一部片一条）
     *   mean / max / median / p25 / p75   票房（亿）
     *   hit      破 5 亿的片数，hitRate 破 5 亿比例
     *   meanRate 样本平均评分（只算有评分的）
     *   peers    评分最接近 rate 的影片里票房最高的 3 部（对标）
     *
     * 为什么不在前端用 /api/movies?limit=100 算：那个接口按票房降序，取到的 100 部
     * 全是头部，破 5 亿比例会算出 100%，完全失真。分位数必须在库里对整个样本算。
     * MySQL 5.7 没有 percentile_cont，分位数用「order by + limit 1 offset k」自己取。
     */
    @GetMapping("/api/movies/stats")
    public Map<String, Object> stats(@RequestParam(required = false) String genre,
                                     @RequestParam(required = false) String period,
                                     @RequestParam(required = false) Double rate) {

        StringBuilder where = new StringBuilder(" where 1 = 1");
        List<Object> args = new ArrayList<>();
        if (genre != null && !genre.isBlank() && !"全部".equals(genre)) {
            where.append(" and (genre_all like ? or genre_main like ?)");
            args.add("%" + genre.trim() + "%");
            args.add("%" + genre.trim() + "%");
        }
        if (period != null && !period.isBlank() && !"全部".equals(period)) {
            where.append(" and schedule_name = ?");
            args.add(period.trim());
        }

        // 内层：一部片一条（票房取各榜次合计），同时保留代表行的 id 用来捞片名与评分
        String inner = " select movie_id, sum(box_yuan) tb,"
                + " substring_index(group_concat(id order by box_yuan desc), ',', 1) mid"
                + " from dim_movie_cf" + where + " group by movie_id";

        Map<String, Object> out = new LinkedHashMap<>();
        long n = dao.count("select count(1) from (" + inner + ") x", args.toArray());
        out.put("n", n);
        if (n == 0) return out;

        List<Map<String, Object>> agg = dao.q(
                "select round(avg(tb) / 1e8, 2) mean, round(max(tb) / 1e8, 2) max,"
                        + " sum(case when tb >= 500000000 then 1 else 0 end) hit"
                        + " from (" + inner + ") x", args.toArray());
        Map<String, Object> a = agg.isEmpty() ? new LinkedHashMap<>() : agg.get(0);

        double mean = Dao.d(a.get("mean"));
        double max = Dao.d(a.get("max"));
        long hit = Dao.i(a.get("hit"));

        out.put("mean", mean);
        out.put("max", max);
        out.put("hit", hit);
        out.put("hitRate", Dao.round(hit * 100.0 / n, 1));
        out.put("median", quantile(inner, args, n, 0.5));
        out.put("p25", quantile(inner, args, n, 0.25));
        out.put("p75", quantile(inner, args, n, 0.75));

        // 样本平均评分：只算有评分的（rate 为 0 表示这部片没有评分）
        List<Map<String, Object>> mr = dao.q(
                "select round(avg(m.rate), 2) mr from (" + inner + ") t"
                        + " join dim_movie_cf m on m.id = cast(t.mid as unsigned)"
                        + " where m.rate > 0 and m.rate <= 10", args.toArray());
        double meanRate = mr.isEmpty() ? 0 : Dao.d(mr.get(0).get("mr"));
        out.put("meanRate", meanRate);

        // 对标：评分最接近目标分的 12 部，再按票房取前 3（近评分但都是小片的话也没参考价值）
        double target = rate == null ? 7.5 : rate;
        List<Object> pargs = new ArrayList<>(args);
        pargs.add(target);
        List<Map<String, Object>> near = dao.q(
                "select m.movie_name name, round(t.tb / 1e8, 2) box, round(m.rate, 1) rate,"
                        + " m.release_year year"
                        + " from (" + inner + ") t"
                        + " join dim_movie_cf m on m.id = cast(t.mid as unsigned)"
                        + " where m.rate > 0 and m.rate <= 10"
                        + " order by abs(m.rate - ?) limit 12", pargs.toArray());
        near.sort((x, y) -> Double.compare(Dao.d(y.get("box")), Dao.d(x.get("box"))));
        List<Map<String, Object>> peers = new ArrayList<>();
        for (int i = 0; i < Math.min(3, near.size()); i++) {
            Map<String, Object> r = near.get(i);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", r.get("name"));
            m.put("box", Dao.round(Dao.d(r.get("box")), 2));
            m.put("rate", Dao.round(Dao.d(r.get("rate")), 1));
            m.put("year", Dao.i(r.get("year")));
            peers.add(m);
        }
        out.put("peers", peers);
        return out;
    }

    /** 分位数：排序后取第 floor((n-1)*q) 条（样本量小，offset 直接算） */
    private double quantile(String inner, List<Object> args, long n, double q) {
        int off = (int) Math.floor((n - 1) * q);
        List<Map<String, Object>> r = dao.q(
                "select tb from (" + inner + ") x order by tb limit 1 offset " + off, args.toArray());
        return r.isEmpty() ? 0 : Dao.round(Dao.d(r.get(0).get("tb")) / 1e8, 2);
    }

    /** 单片详情，路径参数是 movie_id（不是自增 id） */
    @GetMapping("/api/movies/{movieId}")
    public Map<String, Object> detail(@PathVariable long movieId) {
        List<Map<String, Object>> rows = dao.q("""
                select m.id, m.movie_id, m.movie_name, m.list_year, m.release_year, m.release_date,
                       m.schedule_name, m.genre_main, m.genre_all, m.region, m.is_domestic,
                       m.actors, m.director, m.rate, m.avg_price, m.rank_in_year, m.is_top10,
                       t.total_box, t.total_aud, t.max_box, t.batches
                from (
                    select movie_id, sum(box_yuan) total_box, sum(audience) total_aud,
                           max(box_yuan) max_box, count(1) batches,
                           substring_index(group_concat(id order by box_yuan desc), ',', 1) main_id
                    from dim_movie_cf where movie_id = ?
                    group by movie_id
                ) t
                join dim_movie_cf m on m.id = t.main_id
                """, movieId);
        if (rows.isEmpty()) {
            Map<String, Object> empty = new LinkedHashMap<>();
            empty.put("error", "没有这部片");
            return empty;
        }
        Map<String, Object> r = rows.get(0);

        String name = String.valueOf(r.get("movie_name"));
        int listYear = Dao.i(r.get("list_year"));
        int releaseYear = Dao.i(r.get("release_year"));
        String period = String.valueOf(r.get("schedule_name"));
        double totalBox = Dao.d(r.get("total_box"));
        double mainBox = Dao.d(r.get("max_box"));
        int batches = Dao.i(r.get("batches"));
        double rate = Dao.d(r.get("rate"));

        // 口碑 / 票房分档与六象限：一律用首映批次的票房算。
        // 以前是去 ads_rate_box_scatter_cf 按「片名 + 上映年」捞一行，可同一部片的上映年相同、
        // 榜次有好几条（《长空之王》2023 榜 8.50 亿 + 2022 榜 0.01 亿），捞到的可能是那 0.01 亿，
        // 于是 8.55 亿的片被标成「低票房」「票房档 亿元以下」。改成就地算，口径与 ADS 那张表一致。
        double mainYi = mainBox / 100000000;
        double mainWan = mainBox / 10000;
        String quadrant = null;
        String ratingBand;
        String boxBand;
        if (rate <= 0) {
            ratingBand = "未评分";
            quadrant = null;
        } else if (rate < 6.0) {
            ratingBand = "6分以下";
        } else if (rate < 7.0) {
            ratingBand = "6-7分";
        } else if (rate < 7.5) {
            ratingBand = "7-7.5分";
        } else if (rate < 8.0) {
            ratingBand = "7.5-8分";
        } else {
            ratingBand = "8分以上";
        }
        if (mainWan < 10000) {
            boxBand = "亿元以下";
        } else if (mainWan < 50000) {
            boxBand = "1-5亿";
        } else if (mainWan < 100000) {
            boxBand = "5-10亿";
        } else if (mainWan < 300000) {
            boxBand = "10-30亿";
        } else {
            boxBand = "30亿以上";
        }
        if (rate > 0) {
            boolean hiRate = rate >= 7.5;
            boolean midRate = rate >= 7.0;
            boolean hiBox = mainYi >= 5;
            if (hiRate) {
                quadrant = hiBox ? "高口碑高票房" : "高口碑低票房";
            } else if (midRate) {
                quadrant = hiBox ? "中口碑高票房" : "中口碑低票房";
            } else {
                quadrant = hiBox ? "低口碑高票房" : "低口碑低票房";
            }
        }

        // 首映那一年的同档期平均票房：对比条只跟首映批次比，重映那点票房混进来会把均值拉偏
        double peerAvg = Dao.d(dao.q("""
                select round(avg(box_yuan) / 100000000, 2) avg_box
                from dim_movie_cf
                where list_year = ? and schedule_name = ?
                """, listYear, period).get(0).get("avg_box"));

        // 首映那年榜单里，票房比它低的比例，比名次更好懂
        double beat = Dao.d(dao.q("""
                select round(sum(if(box_yuan < ?, 1, 0)) / count(1) * 100, 1) pct
                from dim_movie_cf where list_year = ?
                """, mainBox, listYear).get(0).get("pct"));

        // 每个上榜批次（首映 + 重映 / 跨年），详情里摊开给用户看
        List<Map<String, Object>> batchRows = dao.q("""
                select list_year, release_date, round(box_yuan / 100000000, 2) box_yi,
                       audience, rank_in_year
                from dim_movie_cf where movie_id = ? order by box_yuan desc
                """, movieId);
        List<Map<String, Object>> batchList = new ArrayList<>();
        boolean first = true;
        for (Map<String, Object> b : batchRows) {
            Map<String, Object> x = new LinkedHashMap<>();
            x.put("year", Dao.i(b.get("list_year")));
            x.put("box", Dao.round(Dao.d(b.get("box_yi")), 2));
            x.put("audience", Math.round(Dao.d(b.get("audience"))));
            x.put("rank", Dao.i(b.get("rank_in_year")));
            // 按票房倒序，第一条就是首映那一批次，其余都是重映 / 跨年 / 点映
            x.put("main", first);
            first = false;
            batchList.add(x);
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", Dao.i(r.get("movie_id")));
        m.put("name", name);
        m.put("year", listYear);
        m.put("releaseYear", releaseYear);
        m.put("releaseDate", r.get("release_date"));
        m.put("period", period);
        m.put("genre", firstGenre(r.get("genre_main")));
        m.put("genres", splitNames(r.get("genre_all"), 6));
        m.put("cast", splitNames(r.get("actors"), 8));
        m.put("directors", splitNames(r.get("director"), 3));
        m.put("region", r.get("region"));
        m.put("domestic", Dao.i(r.get("is_domestic")) == 1);
        m.put("rate", rate <= 0 ? null : Dao.round(rate, 1));
        m.put("box", Dao.round(totalBox / 100000000, 2));
        m.put("mainBox", Dao.round(mainBox / 100000000, 2));
        m.put("reBox", Dao.round((totalBox - mainBox) / 100000000, 2));
        m.put("batches", batches);
        m.put("batchList", batchList);
        m.put("avgPrice", Dao.round(Dao.d(r.get("avg_price")), 2));
        m.put("audience", Math.round(Dao.d(r.get("total_aud"))));
        m.put("rankInYear", Dao.i(r.get("rank_in_year")));
        m.put("top10", Dao.i(r.get("is_top10")) == 1);
        m.put("quadrant", quadrant);
        m.put("ratingBand", ratingBand);
        m.put("boxBand", boxBand);
        m.put("peerAvg", peerAvg);
        m.put("beatPct", beat);
        m.put("vsPeer", peerAvg > 0 ? Dao.round(mainBox / 100000000 / peerAvg, 2) : 0);
        return m;
    }

    /** genre_main 可能是「剧情，爱情」，列表里只显示第一个 */
    private static String firstGenre(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v).trim();
        if (s.isEmpty() || "null".equals(s)) return null;
        return s.split("[/，、,]")[0].trim();
    }

    /** 主演 / 导演 / 类型串按 / 切开，最多取 n 个 */
    private static List<String> splitNames(Object v, int n) {
        List<String> out = new ArrayList<>();
        if (v == null) return out;
        String s = String.valueOf(v).trim();
        if (s.isEmpty() || "null".equals(s)) return out;
        for (String t : s.split("[/，、,]")) {
            String x = t.trim();
            if (!x.isEmpty() && !"未知".equals(x) && !out.contains(x)) out.add(x);
            if (out.size() >= n) break;
        }
        return out;
    }
}
