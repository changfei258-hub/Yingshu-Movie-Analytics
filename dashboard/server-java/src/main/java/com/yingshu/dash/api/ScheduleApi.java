package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/schedule —— 档期结构
 * summary：各档期累计票房、影片数、平均评分、场均人次
 * share：逐年各档期票房占比（%），已剔除「未知」档期
 * 数据源：ads_schedule_compare_cf
 */
@RestController
public class ScheduleApi {

    private final Dao dao;

    public ScheduleApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> summary = dao.q("""
                select schedule_name,
                       round(sum(box_yi), 1) box,
                       sum(movie_cnt)        cnt,
                       round(avg(rate), 2)   rate,
                       round(avg(avg_seats), 1) seats
                from ads_schedule_compare_cf
                where schedule_name <> '未知'
                group by schedule_name
                order by box desc
                """);

        List<Map<String, Object>> share = dao.q("""
                select year_num, schedule_name, round(box_share * 100, 1) pct
                from ads_schedule_compare_cf
                where schedule_name <> '未知'
                order by year_num
                """);

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("summary", summary);
        m.put("share", share);
        return m;
    }

    @GetMapping("/api/schedule")
    public Map<String, Object> schedule() {
        return build();
    }
}
