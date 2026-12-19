package com.yingshu.dash.api;

import com.yingshu.dash.dao.Dao;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 数据运维：把「这套数仓现在是什么状态」搬到看板上，而不是只在 DBeaver 里能看。
 *
 * GET /api/ops/status
 *   tables : 8 张表的实时行数（dim_movie_cf + 7 张 ADS）
 *   runs   : 最近 5 次 Azkaban 执行（版本、状态、起止、耗时）
 *   nodes  : 最近一次执行里各节点的耗时（画甘特/条形用）
 *   counts : 数据侧几个关键口径的实时校验值（有评分部数、总票房、榜单年数）
 *
 * 数据源：movie_ads_cf（业务表）+ azkaban_cf.execution_flows / execution_jobs（调度元数据）
 * 只读账号 movieread 已单独授权 azkaban_cf 的这三张表，其余调度表读不到。
 */
@RestController
public class OpsApi {

    private final Dao dao;

    public OpsApi(Dao dao) {
        this.dao = dao;
    }

    /** 状态码含义沿用 Azkaban：50 成功、70 失败、60 杀掉、其余为运行中各类状态 */
    private static String statusName(int s) {
        switch (s) {
            case 50: return "成功";
            case 70: return "失败";
            case 60: return "已终止";
            case 30: return "执行中";
            case 20: return "准备中";
            case 10: return "已提交";
            case 40: return "排队中";
            default: return "状态 " + s;
        }
    }

    @GetMapping("/api/ops/status")
    public Map<String, Object> status() {
        String[] tables = {
                "dim_movie_cf", "ads_year_trend_cf", "ads_schedule_compare_cf",
                "ads_genre_market_cf", "ads_rate_box_scatter_cf", "ads_region_structure_cf",
                "ads_concentration_cf", "ads_top_movie_cf",
        };
        List<Map<String, Object>> rows = new ArrayList<>();
        for (String t : tables) {
            long n;
            try {
                n = dao.count("select count(1) from `" + t + "`");
            } catch (Exception e) {
                n = -1;   // 表被删或者没权限，前端显示"—"而不是整页报错
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", t);
            m.put("rows", n);
            rows.add(m);
        }

        // 最近 5 次执行；时间字段是毫秒时间戳，跨库查 azkaban_cf
        List<Map<String, Object>> runs = dao.q("""
                select e.exec_id, e.version, e.flow_id, e.status, p.name project,
                       from_unixtime(e.start_time / 1000) start_at,
                       from_unixtime(e.end_time / 1000) end_at,
                       round((e.end_time - e.start_time) / 1000) secs
                from azkaban_cf.execution_flows e
                left join azkaban_cf.projects p on p.id = e.project_id
                order by e.exec_id desc
                limit 5
                """);

        List<Map<String, Object>> runList = new ArrayList<>();
        for (Map<String, Object> r : runs) {
            int st = Dao.i(r.get("status"));
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("exec", Dao.i(r.get("exec_id")));
            m.put("version", Dao.i(r.get("version")));
            m.put("flow", r.get("flow_id"));
            m.put("project", r.get("project"));
            m.put("status", st);
            m.put("statusName", statusName(st));
            m.put("start", String.valueOf(r.get("start_at")).substring(0, 19));
            m.put("end", r.get("end_at") == null ? null : String.valueOf(r.get("end_at")).substring(0, 19));
            m.put("secs", Dao.i(r.get("secs")));
            runList.add(m);
        }

        // 最新一次执行（成功的那次）里每个节点耗时，按耗时倒序
        List<Map<String, Object>> nodeRows = dao.q("""
                select j.job_id, j.status,
                       round((j.end_time - j.start_time) / 1000) secs
                from azkaban_cf.execution_jobs j
                where j.exec_id = (
                    select max(e2.exec_id) from azkaban_cf.execution_flows e2 where e2.status = 50
                )
                order by secs desc
                """);
        List<Map<String, Object>> nodes = new ArrayList<>();
        for (Map<String, Object> r : nodeRows) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("job", r.get("job_id"));
            m.put("secs", Dao.i(r.get("secs")));
            m.put("status", Dao.i(r.get("status")));
            nodes.add(m);
        }

        // 数据侧几个关键口径的实时值，用来做「数据体检」
        Map<String, Object> counts = new LinkedHashMap<>();
        List<Map<String, Object>> c = dao.q("""
                select count(1) movies,
                       sum(rate is not null) rated,
                       sum(actors is not null and actors <> '') with_cast,
                       count(distinct list_year) years,
                       count(distinct movie_id) ids,
                       round(sum(box_yuan) / 100000000, 1) total_yi,
                       round(sum(case when rate > 0 then box_yuan else 0 end)
                             / nullif(sum(box_yuan), 0) * 100, 1) rated_box_pct
                from dim_movie_cf
                """);
        if (!c.isEmpty()) {
            Map<String, Object> r = c.get(0);
            counts.put("movies", Dao.i(r.get("movies")));
            counts.put("rated", Dao.i(r.get("rated")));
            counts.put("ratedBoxPct", Dao.round(Dao.d(r.get("rated_box_pct")), 1));
            counts.put("withCast", Dao.i(r.get("with_cast")));
            counts.put("years", Dao.i(r.get("years")));
            counts.put("ids", Dao.i(r.get("ids")));
            counts.put("totalYi", Dao.round(Dao.d(r.get("total_yi")), 1));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("tables", rows);
        out.put("runs", runList);
        out.put("nodes", nodes);
        out.put("counts", counts);
        return out;
    }
}
