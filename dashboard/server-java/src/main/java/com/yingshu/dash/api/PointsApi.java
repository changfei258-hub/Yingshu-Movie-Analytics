package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/**
 * GET /api/pts —— 散点明细（2306 条有评分的年度榜记录，对应 2039 部影片）
 * 每个点：[评分, 票房(亿), 片名, 年份, 象限, 是否首映批次]
 * 数据源：ads_rate_box_scatter_cf
 *
 * 散点保持「年度榜记录」粒度（2306 条），因为这张图要跟 DWS 的分档统计对得上；
 * 但同一部片的重映 / 跨年批次会和首映批次重复出现（《长空之王》8.50 / 0.04 / 0.01 三个点，
 * 267 个点属于这种），前端把它们画成更小更淡的灰点，不让它们干扰相关性判断。
 */
@RestController
public class PointsApi {

    private final Dao dao;

    public PointsApi(Dao dao) {
        this.dao = dao;
    }

    public List<List<Object>> build() {
        // 用「片名 + 上映年」找出每部片的首映批次（票房最大的那条），标成 is_main
        List<Map<String, Object>> rows = dao.q("""
                select s.rate, round(s.box_yi, 2) box, s.movie_name, s.release_year, s.quadrant,
                       case when s.box_yi >= m.mb - 0.0001 then 1 else 0 end is_main
                from ads_rate_box_scatter_cf s
                join (
                    select movie_name, release_year, max(box_yi) mb
                    from ads_rate_box_scatter_cf
                    group by movie_name, release_year
                ) m on m.movie_name = s.movie_name and m.release_year <=> s.release_year
                where s.rate is not null
                order by s.box_yi
                """);

        List<List<Object>> out = new ArrayList<>(rows.size());
        for (Map<String, Object> r : rows) {
            // 少数影片缺年份，保持 null（前端显示成「—」）
            Object year = r.get("release_year") == null ? null : Dao.i(r.get("release_year"));
            out.add(Arrays.asList(
                    Dao.d(r.get("rate")),
                    Dao.d(r.get("box")),
                    r.get("movie_name"),
                    year,
                    r.get("quadrant") == null ? "" : r.get("quadrant"),
                    Dao.i(r.get("is_main"))
            ));
        }
        return out;
    }

    @GetMapping("/api/pts")
    public Map<String, Object> pts() {
        return Map.of("rows", build());
    }
}
