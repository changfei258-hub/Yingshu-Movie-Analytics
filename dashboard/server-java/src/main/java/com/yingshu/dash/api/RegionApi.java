package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * GET /api/region —— 国产 / 进口结构
 * 每年两行：is_domestic = 1 国产、0 进口
 * 字段：票房（亿）、影片数、平均评分、票房份额
 * 数据源：ads_region_structure_cf
 */
@RestController
public class RegionApi {

    private final Dao dao;

    public RegionApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        List<Map<String, Object>> rows = dao.q(
                "select * from ads_region_structure_cf order by year_num, is_domestic");

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("rows", rows);
        return m;
    }

    @GetMapping("/api/region")
    public Map<String, Object> region() {
        return build();
    }
}
