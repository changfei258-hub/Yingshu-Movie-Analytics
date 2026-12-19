package com.yingshu.dash;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * 映数大屏后端启动类
 * <p>
 * 起来之后：
 * 1. /api/** 是数据接口（12 个，与 Flask 版一一对应）
 * 2. / 直接返回 web/index.html，前端不用另开服务
 */
@SpringBootApplication
public class DashApplication {

    public static void main(String[] args) {
        SpringApplication.run(DashApplication.class, args);
        System.out.println();
        System.out.println("  映数大屏已启动  →  http://127.0.0.1:8000");
        System.out.println("  自检接口        →  http://127.0.0.1:8000/api/health");
        System.out.println();
    }
}
