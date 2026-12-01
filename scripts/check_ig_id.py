import http.client
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlencode


def get_graph(token, node, **fields):
    connection = http.client.HTTPSConnection("graph.facebook.com", timeout=15)
    try:
        connection.request("GET", f"/v24.0/{node}?{urlencode(fields)}",
                           headers={"Authorization": f"Bearer {token}"})
        response = connection.getresponse()
        body = json.loads(response.read())
        return body if isinstance(body, dict) else {}
    except (ValueError, OSError, http.client.HTTPException):
        return {}
    finally:
        connection.close()


def find_accounts(token):
    fields = "instagram_business_account{id,username}"
    accounts = {}

    def add(page):
        account = page.get("instagram_business_account") if isinstance(page, dict) else None
        if isinstance(account, dict) and re.fullmatch(r"[0-9]+", str(account.get("id", ""))):
            accounts[str(account["id"])] = account

    add(get_graph(token, "me", fields=fields))

    options = {"fields": fields, "limit": 100}
    seen = set()
    while True:
        result = get_graph(token, "me/accounts", **options)
        for page in result.get("data", []):
            add(page)
        paging = result.get("paging", {})
        cursor = paging.get("cursors", {}).get("after")
        if not paging.get("next") or not cursor or cursor in seen:
            break
        seen.add(cursor)
        options["after"] = cursor
    return accounts.values()


def run_check():
    token = os.environ.get("IG_ACCESS_TOKEN", "").strip()
    configured = os.environ.get("IG_USER_ID", "").strip()
    if not token:
        sys.exit("找不到目前的 Facebook 登入 Token。")
    node_type = None
    if re.fullmatch(r"[0-9]+", configured):
        metadata = get_graph(token, configured, fields="id", metadata=1).get("metadata", {})
        node_type = metadata.get("type")
        if node_type not in {"user", "page", "ig_user", "instagram_user", "instagram_business_asset"}:
            node_type = None
    accounts = []
    for account in find_accounts(token):
        ig_id = str(account.get("id", ""))
        if not re.fullmatch(r"[0-9]+", ig_id):
            continue
        profile = get_graph(token, ig_id, fields="username,followers_count")
        count = profile.get("followers_count")
        username = profile.get("username")
        if type(count) is int and count >= 0 and isinstance(username, str) and username:
            accounts.append({"id": ig_id, "username": username, "matches_configured": ig_id == configured})
    Path(sys.argv[1]).write_text(json.dumps({"node_type": node_type, "accounts": accounts}), encoding="utf-8")
    print(f"驗證可查詢粉絲數的 IG 帳號數量：{len(accounts)}。")


if __name__ == "__main__":
    run_check()
