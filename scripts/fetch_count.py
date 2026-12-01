import http.client
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlencode


def fetch_snapshot(dashboard_check=False):
    instagram_token = "" if dashboard_check else os.environ.get("IG_LOGIN_TOKEN", "").strip()
    token = instagram_token or os.environ.get("IG_ACCESS_TOKEN", "").strip()
    if dashboard_check:
        host = "graph.facebook.com"
    else:
        host = "graph.instagram.com" if instagram_token else os.environ.get("IG_GRAPH_HOST", "graph.facebook.com")
    if host not in {"graph.facebook.com", "graph.instagram.com"}:
        sys.exit("IG_GRAPH_HOST 只能設定為 Meta 的 Instagram API 主機。")
    if not token:
        sys.exit("先在 GitHub Secrets 設定 Instagram 或 Facebook 登入的 Token。")

    account = "me" if host == "graph.instagram.com" else os.environ.get("IG_USER_ID", "").strip()
    if host == "graph.facebook.com" and not re.fullmatch(r"[0-9]+", account):
        sys.exit("使用 Facebook 登入時，須設定 IG_USER_ID。")

    params = {"fields": "followers_count" if dashboard_check else "username,followers_count"}
    headers = {"Authorization": f"Bearer {token}"}
    version = "v24.0"
    if dashboard_check:
        # Match the dashboard request in the manual check, including its API version.
        params["access_token"] = token
        headers = {}
        version = "v21.0"

    conn = http.client.HTTPSConnection(host, timeout=15)
    try:
        conn.request("GET", f"/{version}/{account}?{urlencode(params)}", headers=headers)
        response = conn.getresponse()
        payload = json.loads(response.read())
    except (OSError, http.client.HTTPException, UnicodeError, ValueError):
        sys.exit("讀取 Meta API 失敗。")
    finally:
        conn.close()

    if response.status != 200 or not isinstance(payload, dict) or "error" in payload:
        error = payload.get("error") if isinstance(payload, dict) else None
        codes = [f"HTTP {response.status}"]
        if isinstance(error, dict):
            for key in ("code", "error_subcode"):
                if type(error.get(key)) is int:
                    codes.append(f"{key} {error[key]}")
        message = str(error.get("message", "")).lower() if isinstance(error, dict) else ""
        if "node type (page)" in message:
            hint = "目前的 ID 指向 Facebook 粉絲專頁。"
        elif "node type (user)" in message:
            hint = "目前的 ID 指向 Facebook 使用者。"
        elif "appsecret_proof" in message:
            hint = "Meta App 要求 appsecret_proof。"
        elif "permission" in message:
            hint = "Meta 回報權限問題，請確認 Token 對此帳號的存取權限。"
        elif "nonexisting field" in message or "non-existing field" in message:
            hint = "Meta 回報欄位不存在，請確認 ID 指向 Instagram 專業帳號。"
        else:
            hint = ""
        sys.exit(f"Meta API 拒絕查詢（{', '.join(codes)}）。{hint}")

    accounts = payload.get("data")
    if host == "graph.instagram.com" and isinstance(accounts, list):
        payload = accounts[0] if len(accounts) == 1 and isinstance(accounts[0], dict) else {}
    count = payload.get("followers_count")
    username = payload.get("username")
    if type(count) is not int or count < 0:
        sys.exit("Meta API 未回傳有效的粉絲總數。")
    if not dashboard_check and (not isinstance(username, str) or not username.strip()):
        sys.exit("Meta API 未回傳 Instagram 帳號名稱。")

    return {
        "count": count,
        "username": username,
        "updatedAt": datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z"),
    }


if __name__ == "__main__":
    mode = sys.argv[1]
    snapshot = fetch_snapshot(dashboard_check=mode == "--check-dashboard")
    if mode in {"--check", "--check-dashboard"}:
        print("成功驗證 Meta 授權並取得 Instagram 粉絲總數。")
    else:
        Path(mode).write_text(json.dumps(snapshot) + "\n", encoding="utf-8")
