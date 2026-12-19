package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/concentration —— 头部集中度
 * lorenz：每年票房累计曲线（抽样到约 120 个点，点内为 [影片占比%, 票房占比%]）
 * hhi：每年的赫芬达尔指数
 * 数据源：ads_concentration_cf
 */
@RestController
public class ConcentrationApi {

    /** 洛伦兹曲线抽样点数，太多浏览器画不动 */
    private static final int MAX_POINTS = 120;

    private final Dao dao;

    public ConcentrationApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> rows = dao.q("""
                select year_num, rank_in_year rk, round(cum_share * 100, 1) cum, hhi
                from ads_concentration_cf
                order by year_num, rank_in_year
                """);

        Map<Integer, List<Double>> grouped = new LinkedHashMap<>();
        Map<Integer, Double> hhi = new LinkedHashMap<>();

        for (Map<String, Object> r : rows) {
            int y = Dao.i(r.get("year_num"));
            hhi.putIfAbsent(y, Dao.round(Dao.d(r.get("hhi")), 1));
            grouped.computeIfAbsent(y, k -> new ArrayList<>()).add(Dao.d(r.get("cum")));
        }

        Map<Integer, List<List<Double>>> lorenz = new LinkedHashMap<>();
        for (Map.Entry<Integer, List<Double>> e : grouped.entrySet()) {
            List<Double> arr = e.getValue();
            int n = arr.size();
            int step = Math.max(1, n / MAX_POINTS);
            List<List<Double>> pts = new ArrayList<>();
            for (int i = 0; i < n; i += step) {
                pts.add(List.of(Dao.round(i * 100.0 / n, 1), arr.get(i)));
            }
            lorenz.put(e.getKey(), pts);
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("lorenz", lorenz);
        m.put("hhi", hhi);
        return m;
    }

    @GetMapping("/api/concentration")
    public Map<String, Object> concentration() {
        return build();
    }
}
