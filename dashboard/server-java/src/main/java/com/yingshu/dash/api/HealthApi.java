package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/** GET /api/health —— 连通性自检：数据库通不通、ADS 表有没有数据 */
@RestController
public class HealthApi {

    private final Dao dao;

    public HealthApi(Dao dao) {
        this.dao = dao;
    }

    public Map<String, Object> build() {
        Map<String, Object> m = new LinkedHashMap<>();
        try {
            long rows = dao.count("select count(1) c from ads_rate_box_scatter_cf");
            m.put("ok", true);
            m.put("rows", rows);
            m.put("db", "movie_ads_cf");
        } catch (Exception e) {
            m.put("ok", false);
            m.put("error", e.getClass().getSimpleName() + ": " + e.getMessage());
        }
        return m;
    }

    @GetMapping("/api/health")
    public ResponseEntity<Map<String, Object>> health() {
        Map<String, Object> data = build();
        boolean ok = Boolean.TRUE.equals(data.get("ok"));
        return ResponseEntity.status(ok ? HttpStatus.OK : HttpStatus.INTERNAL_SERVER_ERROR).body(data);
    }
}
