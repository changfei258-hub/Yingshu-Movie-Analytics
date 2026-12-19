package com.yingshu.dash.api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * GET /api/snapshot —— 整屏快照
 * 把各接口的 build() 拼成一个 JSON，前端首屏只发一个请求。
 * 这里不写任何 SQL，口径全部来自各自的 Api 类。
 */
@RestController
public class SnapshotApi {

    private final KpiApi kpi;
    private final TrendApi trend;
    private final ScheduleApi schedule;
    private final GenreApi genre;
    private final QuadrantApi quadrant;
    private final PointsApi points;
    private final BandApi band;
    private final RegionApi region;
    private final ConcentrationApi concentration;
    private final TopApi top;

    public SnapshotApi(KpiApi kpi, TrendApi trend, ScheduleApi schedule, GenreApi genre,
                       QuadrantApi quadrant, PointsApi points, BandApi band,
                       RegionApi region, ConcentrationApi concentration, TopApi top) {
        this.kpi = kpi;
        this.trend = trend;
        this.schedule = schedule;
        this.genre = genre;
        this.quadrant = quadrant;
        this.points = points;
        this.band = band;
        this.region = region;
        this.concentration = concentration;
        this.top = top;
    }

    public Map<String, Object> build() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("kpi", kpi.build());
        m.put("trend", trend.build());
        m.put("schedule", schedule.build());
        m.put("genre", genre.build());
        m.put("quadrant", quadrant.build());
        m.put("band", band.build());
        m.put("region", region.build());
        m.put("concentration", concentration.build());
        m.put("top", top.build());
        m.put("pts", points.build());
        return m;
    }

    @GetMapping("/api/snapshot")
    public Map<String, Object> snapshot() {
        return build();
    }
}
