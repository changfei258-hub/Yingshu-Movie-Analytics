package com.yingshu.dash.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.security.SecureRandom;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 登录鉴权（课程设计演示级）
 *
 * POST /api/login    { "username": "cf", "password": "123456" }
 *      200 -> { ok:true, token, name, role }
 *      401 -> { ok:false, msg }
 * GET  /api/session  带 X-Token 头校验令牌是否仍然有效
 *
 * 说明：账号表写死在内存里，令牌也只存在内存中，重启后端即失效。
 * 这样做是为了让登录链路（表单 -> 接口 -> 令牌 -> 门禁）完整可演示，
 * 又不引入用户表、密码哈希、Spring Security 这一整套。
 */
@RestController
public class LoginApi {

    /** 账号 -> 密码|显示名|角色，演示用 */
    private static final Map<String, String[]> USERS = new LinkedHashMap<>();
    private static final Map<String, String[]> TOKENS = new ConcurrentHashMap<>();
    private static final SecureRandom RAND = new SecureRandom();

    static {
        USERS.put("cf", new String[]{"123456", "cf", "管理员"});
        USERS.put("demo", new String[]{"123456", "访客", "只读"});
    }

    @PostMapping("/api/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody(required = false) Map<String, String> body) {
        Map<String, Object> out = new LinkedHashMap<>();
        String user = body == null ? null : body.get("username");
        String pass = body == null ? null : body.get("password");

        if (user == null || pass == null || user.trim().isEmpty() || pass.isEmpty()) {
            out.put("ok", false);
            out.put("msg", "账号或密码不能为空");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(out);
        }

        String[] u = USERS.get(user.trim());
        if (u == null || !u[0].equals(pass)) {
            out.put("ok", false);
            out.put("msg", "账号或密码不正确");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(out);
        }

        String token = newToken();
        TOKENS.put(token, new String[]{u[1], u[2]});

        out.put("ok", true);
        out.put("token", token);
        out.put("name", u[1]);
        out.put("role", u[2]);
        return ResponseEntity.ok(out);
    }

    @GetMapping("/api/session")
    public ResponseEntity<Map<String, Object>> session(
            @RequestHeader(value = "X-Token", required = false) String token) {
        Map<String, Object> out = new LinkedHashMap<>();
        String[] u = token == null ? null : TOKENS.get(token);
        if (u == null) {
            out.put("ok", false);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(out);
        }
        out.put("ok", true);
        out.put("name", u[0]);
        out.put("role", u[1]);
        return ResponseEntity.ok(out);
    }

    private static String newToken() {
        byte[] b = new byte[16];
        RAND.nextBytes(b);
        StringBuilder sb = new StringBuilder();
        for (byte x : b) sb.append(String.format("%02x", x));
        return sb.toString();
    }
}
