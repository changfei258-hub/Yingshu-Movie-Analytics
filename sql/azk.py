# -*- coding: utf-8 -*-
"""Azkaban 小工具：查 flow、触发执行、看状态。

用法：
    python azk.py flows          # 列出 projectId=8 的 flow
    python azk.py run            # 触发执行 basic
    python azk.py status <exec>  # 查某次执行
"""
import json
import sys
import time

import requests

BASE = "http://YOUR_VM_IP:8081"
PROJ = 8
FLOW = "basic"


def login():
    s = requests.Session()
    r = s.post(BASE, data={"action": "login", "username": "cf", "password": "YOUR_PASSWORD"}, timeout=15)
    try:
        sid = r.json()["session.id"]
    except Exception:
        print("登录失败：", r.text[:200])
        sys.exit(1)
    s.sid = sid
    return s


def main():
    act = sys.argv[1] if len(sys.argv) > 1 else "flows"
    s = login()
    print("session", s.sid)

    if act == "flows":
        r = s.get(BASE + "/manager", params={"ajax": "fetchProjectFlows", "projectId": PROJ, "session.id": s.sid}, timeout=20)
        try:
            for f in r.json():
                print("flow:", f.get("flowId"), "version:", f.get("version"))
        except Exception:
            print(r.text[:600])

    elif act == "run":
        r = s.post(BASE + "/executor", data={
            "ajax": "executeFlow",
            "projectId": PROJ,
            "project": "basic",
            "flow": FLOW,
            "session.id": s.sid,
        }, timeout=30)
        print(r.text[:400])

    elif act == "status":
        ex = sys.argv[2]
        r = s.get(BASE + "/executor", params={
            "ajax": "fetchexecflow", "execid": ex, "session.id": s.sid}, timeout=30)
        try:
            d = r.json()
            print("status:", d.get("status"), "start:", d.get("startTime"), "end:", d.get("endTime"))
            for n in d.get("nodes", []):
                print("  ", n.get("id"), n.get("status"), n.get("startTime"), n.get("endTime"))
        except Exception:
            print(r.text[:600])


if __name__ == "__main__":
    main()
