package com.yingshu.dash.api;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * 根路径入口：统一先到登录页。
 * 登录页自己会判断令牌还在不在，已登录就直接 replace 到 index.html，
 * 所以这里不需要读 Cookie 或会话。
 */
@Controller
public class LoginEntry {

    @GetMapping("/")
    public String root() {
        return "redirect:/login.html";
    }
}
