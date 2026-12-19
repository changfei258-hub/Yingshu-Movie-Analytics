package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/trend —— 年度趋势
 * 票房、观影人次（亿）、平均票价、上映片数、平均评分、CR4 / CR10（%）
 * 数据源：ads_year_trend_cf
 */
@RestController
public class TrendApi {

    private final Dao dao;

    public TrendApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> rows = dao.q("select * from ads_year_trend_cf order by year_num");

        List<Integer> years = new ArrayList<>();
        List<Double> box = new ArrayList<>();
        List<Double> aud = new ArrayList<>();
        List<Double> price = new ArrayList<>();
        List<Integer> mcount = new ArrayList<>();
        List<Double> arate = new ArrayList<>();
        List<Double> cr4 = new ArrayList<>();
        List<Double> cr10 = new ArrayList<>();

        for (Map<String, Object> r : rows) {
            years.add(Dao.i(r.get("year_num")));
            box.add(Dao.round(Dao.d(r.get("total_box_yi")), 1));
            aud.add(Dao.round(Dao.i(r.get("audience_cnt")) / 1e8, 2));
            price.add(Dao.round(Dao.d(r.get("avg_price")), 2));
            mcount.add(Dao.i(r.get("movie_cnt")));
            arate.add(Dao.round(Dao.d(r.get("avg_rate")), 2));
            cr4.add(Dao.round(Dao.d(r.get("cr4")) * 100, 1));
            cr10.add(Dao.round(Dao.d(r.get("cr10")) * 100, 1));
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("years", years);
        m.put("box", box);
        m.put("aud", aud);
        m.put("price", price);
        m.put("mcount", mcount);
        m.put("arate", arate);
        m.put("cr4", cr4);
        m.put("cr10", cr10);
        return m;
    }

    @GetMapping("/api/trend")
    public Map<String, Object> trend() {
        return build();
    }
}
