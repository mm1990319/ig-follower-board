import argparse
import json
import math
import os
from datetime import date, datetime, timedelta, timezone
from pathlib import Path


TAIPEI = timezone(timedelta(hours=8))
WINDOWS = (30, 90)
STEP = 1000


def taipei_day(updated_at):
    return datetime.fromisoformat(updated_at.replace("Z", "+00:00")).astimezone(TAIPEI).date()


def read_history(raw, username, today):
    try:
        payload = json.loads(raw)
    except (TypeError, ValueError):
        return {}
    if not isinstance(payload, dict) or payload.get("username") != username:
        return {}

    days = payload.get("days")
    if not isinstance(days, dict):
        return {}
    observations = {}
    for day, count in days.items():
        try:
            observed = date.fromisoformat(day)
        except (TypeError, ValueError):
            continue
        if type(count) is int and count > 0 and 0 <= (today - observed).days <= max(WINDOWS):
            observations[observed] = count
    return observations


def milestone(count, today, observations):
    target = (count // STEP + 1) * STEP
    dates = set()
    for window in WINDOWS:
        eligible = [day for day in observations if 0 < (today - day).days <= window]
        if not eligible:
            continue
        anchor = min(eligible)
        growth = count - observations[anchor]
        if growth > 0:
            days = math.ceil((target - count) * (today - anchor).days / growth)
            dates.add((today + timedelta(days=days)).isoformat())
    ordered = sorted(dates)
    return {
        "target": target,
        "remaining": target - count,
        "progress": round((count % STEP) * 100 / STEP, 1),
        "earliest": ordered[0] if ordered else None,
        "latest": ordered[-1] if ordered else None,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("snapshot", type=Path)
    parser.add_argument("history", type=Path, nargs="?")
    parser.add_argument("--day", action="store_true")
    args = parser.parse_args()

    snapshot = json.loads(args.snapshot.read_text(encoding="utf-8"))
    today = taipei_day(snapshot["updatedAt"])
    if args.day:
        print(f"date={today.isoformat()}")
        return
    if not args.history:
        parser.error("history is required to calculate the forecast")

    username = snapshot["username"]
    seed = read_history(os.environ.get("FOLLOWER_FORECAST_SEED", ""), username, today)
    history_text = args.history.read_text(encoding="utf-8") if args.history.exists() else ""
    history = read_history(history_text, username, today)
    # Use the same 30 and 90 day windows as the dashboard. The seed never enters the cache.
    snapshot["milestone"] = milestone(snapshot["count"], today, {**seed, **history})
    args.snapshot.write_text(json.dumps(snapshot) + "\n", encoding="utf-8")

    if snapshot["count"] > 0:
        history[today] = snapshot["count"]
    args.history.parent.mkdir(parents=True, exist_ok=True)
    args.history.write_text(json.dumps({
        "username": username,
        "days": {day.isoformat(): count for day, count in sorted(history.items())},
    }) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
