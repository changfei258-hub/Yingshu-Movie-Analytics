package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/quadrant —— 口碑兑现度
 * quad：六象限分布（高/中/低口碑 × 高/低票房）
 * conv：各口碑档冲上高票房的转化率
 * 口径：高口碑 ≥7.5、中口碑 7.0—7.5、低口碑 <7.0；高票房 ≥5 亿元
 * 数据源：ads_rate_box_scatter_cf
 */
@RestController
public class QuadrantApi {

    private final Dao dao;

    public QuadrantApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> quadRows = dao.q("""
                select quadrant q, count(1) c, round(sum(box_yi), 1) box
                from ads_rate_box_scatter_cf
                group by quadrant
                """);

        List<Map<String, Object>> convRows = dao.q("""
                select case when rate >= 7.5 then '高'
                            when rate >= 7.0 then '中'
                            else '低' end b,
                       count(1) total,
                       sum(case when box_yi >= 5 then 1 else 0 end) high
                from ads_rate_box_scatter_cf
                group by b
                """);

        List<Map<String, Object>> quad = new ArrayList<>();
        for (Map<String, Object> r : quadRows) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("name", r.get("q"));
            item.put("count", Dao.i(r.get("c")));
            item.put("box", Dao.d(r.get("box")));
            quad.add(item);
        }

        Map<String, Object> conv = new LinkedHashMap<>();
        for (Map<String, Object> r : convRows) {
            long total = Dao.i(r.get("total"));
            long high = Dao.i(r.get("high"));
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("total", total);
            item.put("high", high);
            item.put("rate", total == 0 ? 0 : Dao.round(high * 100.0 / total, 1));
            conv.put(String.valueOf(r.get("b")), item);
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("quad", quad);
        m.put("conv", conv);
        return m;
    }

    @GetMapping("/api/quadrant")
    public Map<String, Object> quadrant() {
        return build();
    }
}
