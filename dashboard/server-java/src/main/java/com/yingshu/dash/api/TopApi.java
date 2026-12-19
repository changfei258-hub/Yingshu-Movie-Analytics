package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeSet;

/**
 * GET /api/top —— 年度榜单
 * data：{年份: [TOP20 影片]}，每部含排名、片名、票房、评分、档期
 * years：有榜单的年份列表
 * 数据源：ads_top_movie_cf
 */
@RestController
public class TopApi {

    private final Dao dao;

    public TopApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> rows = dao.q("""
                select year_num, rank_in_year, movie_name, round(box_yi, 2) box,
                       rate, schedule_name
                from ads_top_movie_cf
                order by year_num, rank_in_year
                """);

        Map<Integer, List<Map<String, Object>>> data = new LinkedHashMap<>();
        for (Map<String, Object> r : rows) {
            int y = Dao.i(r.get("year_num"));
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("rank", Dao.i(r.get("rank_in_year")));
            item.put("name", r.get("movie_name"));
            item.put("box", Dao.d(r.get("box")));
            item.put("rate", r.get("rate") == null ? 0 : Dao.d(r.get("rate")));
            item.put("sched", r.get("schedule_name"));
            data.computeIfAbsent(y, k -> new ArrayList<>()).add(item);
        }

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("years", new ArrayList<>(new TreeSet<>(data.keySet())));
        m.put("data", data);
        return m;
    }

    @GetMapping("/api/top")
    public Map<String, Object> top() {
        return build();
    }
}
