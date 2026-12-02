import http.client
import json
import os
from datetime import datetime, timezone
from urllib.request import Request, urlopen


def published_in_current_slot(value, now):
    if not isinstance(value, str):
        return False
    try:
        observed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return False
    start = now.replace(minute=(now.minute // 30) * 30, second=0, microsecond=0)
    return observed.tzinfo is not None and start <= observed <= now


def already_published(base_url, now):
    if not base_url:
        return False
    url = base_url.rstrip("/") + "/followers.json?slot_check=" + str(int(now.timestamp()))
    try:
        request = Request(url, headers={"Cache-Control": "no-cache"})
        with urlopen(request, timeout=8) as response:
            snapshot = json.loads(response.read(65536))
    except (OSError, ValueError, http.client.HTTPException):
        return False
    return isinstance(snapshot, dict) and published_in_current_slot(snapshot.get("updatedAt"), now)


if __name__ == "__main__":
    fresh = already_published(os.environ.get("BOARD_URL", ""), datetime.now(timezone.utc))
    print(f"fresh={str(fresh).lower()}")
