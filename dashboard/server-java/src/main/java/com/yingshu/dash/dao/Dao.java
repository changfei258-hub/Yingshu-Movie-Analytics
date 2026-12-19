package com.yingshu.dash.dao;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Map;

/**
 * 取数工具：所有接口都通过它执行 SQL，SQL 直接写在各自的 Api 类里，
 * 不搞 XML 映射，一门课的项目没必要绕那一圈。
 */
@Component
public class Dao {

    private final JdbcTemplate jdbc;

    public Dao(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** 查多行，返回「字段名 → 值」的列表（字段名就是 SQL 里的别名） */
    public List<Map<String, Object>> q(String sql, Object... args) {
        return jdbc.queryForList(sql, args);
    }

    /** 查一个整数（count / sum） */
    public long count(String sql, Object... args) {
        Long v = jdbc.queryForObject(sql, Long.class, args);
        return v == null ? 0L : v;
    }

    /** MySQL 的 DECIMAL / INT / BIGINT 统一转 double，省得每处都判类型 */
    public static double d(Object v) {
        if (v == null) return 0d;
        if (v instanceof BigDecimal b) return b.doubleValue();
        if (v instanceof Number n) return n.doubleValue();
        return Double.parseDouble(v.toString());
    }

    /** 取整数 */
    public static int i(Object v) {
        if (v == null) return 0;
        if (v instanceof Number n) return n.intValue();
        return Integer.parseInt(v.toString());
    }

    /**
     * 保留 s 位小数，口径与 Python 的 round() 完全一致：
     * 用 double 的精确二进制值做 HALF_EVEN（不能用 BigDecimal.valueOf，
     * 它走的是最短十进制表示，0.3655 这种会差出 0.1）。
     */
    public static double round(double v, int s) {
        return new BigDecimal(v).setScale(s, RoundingMode.HALF_EVEN).doubleValue();
    }
}
