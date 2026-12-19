package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/genre —— 类型市场
 * <p>
 * genre_main 是多值字段（如「剧情， 喜剧， 动画」），统一取主类型：
 * 先把中文逗号换成英文逗号，再取第一个逗号前的部分。
 * 数据源：ads_genre_market_cf
 */
@RestController
public class GenreApi {

    /** 取主类型的 SQL 片段，rank 与 river 两个查询共用 */
    private static final String MAIN_GENRE =
            "substring_index(replace(genre_main, '，', ','), ',', 1)";

    private final Dao dao;

    public GenreApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> rankRows = dao.q("""
                select %s g, round(sum(box_yi), 1) box, sum(movie_cnt) cnt
                from ads_genre_market_cf
                where genre_main <> ''
                group by g
                order by box desc
                """.formatted(MAIN_GENRE));

        // 前 8 个主类型进河流图
        List<String> top = new ArrayList<>();
        for (Map<String, Object> r : rankRows) {
            Object g = r.get("g");
            if (g != null && !"".equals(g.toString())) {
                top.add(g.toString());
                if (top.size() == 8) break;
            }
        }

        // 排行榜取前 10（前端只用前 8，留着给以后扩展）
        List<Map<String, Object>> rank = new ArrayList<>();
        for (Map<String, Object> r : rankRows) {
            if (rank.size() == 10) break;
            Object g = r.get("g");
            if (g == null || "".equals(g.toString())) continue;
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("name", g.toString());
            item.put("box", Dao.d(r.get("box")));
            rank.add(item);
        }

        List<Map<String, Object>> river = new ArrayList<>(dao.q("""
                select year_num, %s g, round(sum(box_yi), 1) box
                from ads_genre_market_cf
                where genre_main <> ''
                group by year_num, g
                """.formatted(MAIN_GENRE)));
        river.removeIf(r -> !top.contains(String.valueOf(r.get("g"))));

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("rank", rank);
        m.put("top", top);
        m.put("river", river);
        return m;
    }

    @GetMapping("/api/genre")
    public Map<String, Object> genre() {
        return build();
    }
}
