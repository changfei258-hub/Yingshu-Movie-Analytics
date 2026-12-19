package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/kpi —— 首页那条指标带
 * 总票房（亿元）、入仓影片数、评分覆盖率（%）、年度平均票价（元）
 */
@RestController
public class KpiApi {

    private final Dao dao;

    public KpiApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> trend = dao.q("select * from ads_year_trend_cf order by year_num");
        long rated = dao.count("select count(1) c from ads_rate_box_scatter_cf");
        long total = dao.count("select count(1) c from ads_concentration_cf");

        double box = 0, price = 0;
        for (Map<String, Object> r : trend) {
            box += Dao.d(r.get("total_box_yi"));
            price += Dao.d(r.get("avg_price"));
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("box", Dao.round(box, 1));
        m.put("movies", total);
        m.put("rated", rated);
        m.put("cover", total == 0 ? 0 : Dao.round(rated * 100.0 / total, 1));
        m.put("years", trend.size());
        m.put("avg_price", trend.isEmpty() ? 0 : Dao.round(price / trend.size(), 2));
        m.put("first_year", trend.isEmpty() ? null : trend.get(0).get("year_num"));
        m.put("last_year", trend.isEmpty() ? null : trend.get(trend.size() - 1).get("year_num"));

        // 评分的票房口径：按行数算会被上千部小片拉低，按票房算才是图表里"看得见的那部分"
        List<Map<String, Object>> cov = dao.q(
                "select round(sum(case when rate > 0 then box_yuan else 0 end) / nullif(sum(box_yuan), 0) * 100, 1) cover_box, "
                        + "round(sum(case when rate > 0 then box_yuan else 0 end) / 1e8, 1) rated_box "
                        + "from dim_movie_cf");
        if (!cov.isEmpty()) {
            m.put("cover_box", cov.get(0).get("cover_box"));
            m.put("rated_box", cov.get(0).get("rated_box"));
        }
        return m;
    }

    @GetMapping("/api/kpi")
    public Map<String, Object> kpi() {
        return build();
    }
}
