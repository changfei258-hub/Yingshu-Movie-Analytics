package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/band —— 评分档 × 票房档
 * cells：二维分布格（评分档 rb、票房档 bb、影片数 c）
 * avg：各评分档的平均票房
 * 数据源：ads_rate_box_scatter_cf
 */
@RestController
public class BandApi {

    private final Dao dao;

    public BandApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> cells = dao.q("""
                select rating_band rb, box_band bb, count(1) c
                from ads_rate_box_scatter_cf
                group by rb, bb
                """);

        List<Map<String, Object>> avg = dao.q("""
                select rating_band rb, round(avg(box_yi), 2) avg_box, count(1) c
                from ads_rate_box_scatter_cf
                group by rb
                """);

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("cells", cells);
        m.put("avg", avg);
        return m;
    }

    @GetMapping("/api/band")
    public Map<String, Object> band() {
        return build();
    }
}
