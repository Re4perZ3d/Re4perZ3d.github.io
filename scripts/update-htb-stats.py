#!/usr/bin/env python3
"""
Refresh the HTB counts in data/stats.yaml from the official HTB API (v4).

Auth: HTB App Token in the HTB_API_TOKEN environment variable (never written
to disk or printed). Stdlib only.

Updated rows: machines, sherlocks, challenges, and level when the profile
response carries a level field (see find_level). Left alone on purpose: rank
(the API's rank field does not match the value shown on the site) and the
season row (manual edit).

Also writes the newest entry of the profile activity feed (API v5) to
data/activity.yaml for the homepage's "currently hacking" line.

Usage:
    HTB_API_TOKEN=... python3 scripts/update-htb-stats.py [--dry-run] [--debug]
"""
import argparse
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
STATS_YAML = ROOT / "data" / "stats.yaml"
API = "https://labs.hackthebox.com/api/v4"
API_V5 = "https://labs.hackthebox.com/api/v5"
ACTIVITY_YAML = ROOT / "data" / "activity.yaml"
PROFILE_ID = "1720033"

# key in stats.yaml -> (endpoint, path into the JSON response)
ENDPOINTS = {
    "machines":   (f"/user/profile/basic/{PROFILE_ID}", ("profile", "system_owns")),
    "sherlocks":  (f"/user/profile/progress/sherlocks/{PROFILE_ID}", ("profile", "challenge_owns", "solved")),
    "challenges": (f"/user/profile/progress/challenges/{PROFILE_ID}", ("profile", "challenge_owns", "solved")),
}


def fetch(endpoint, token, base=API):
    req = urllib.request.Request(base + endpoint, headers={
        "Authorization": f"Bearer {token}",
        "Accept": "application/json",
        "User-Agent": "personal-site-stats/1.0",
    })
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def dig(obj, path):
    for k in path:
        obj = obj[k]
    return obj


LEVEL_KEYS = ("level", "current_level", "user_level", "xp_level", "profile_level")


def find_level(profile):
    """Return the profile level as an int, or None if the response has none.

    HTB's level/XP system is newer than the community API docs, so look for a
    level-like key on the profile and one level down (e.g. {"xp": {"level": 82}}).
    """
    candidates = [profile] + [v for v in profile.values() if isinstance(v, dict)]
    for obj in candidates:
        for key in LEVEL_KEYS:
            val = obj.get(key)
            if isinstance(val, str) and val.isdigit():
                val = int(val)
            if isinstance(val, int) and not isinstance(val, bool) and 1 <= val <= 1000:
                return val
    return None


def current_value(key):
    m = re.search(r'- \{ key: "' + re.escape(key) + r'",\s*value: "([^"]*)"', STATS_YAML.read_text(encoding="utf-8"))
    return m.group(1) if m else None


def update_activity(token, dry_run):
    """Write the newest activity entry; never fail the run over it."""
    try:
        res = fetch(f"/user/profile/activity/{PROFILE_ID}?per_page=5", token, base=API_V5)
        items = res.get("data") or []
        item = next((i for i in items if isinstance(i, dict) and i.get("name")), None)
    except Exception as e:
        print(f"activity: skipped ({type(e).__name__})")
        return False
    if not item:
        print("activity: feed empty; left as is")
        return False
    latest = {
        "type": str(item.get("type", "")),
        "name": str(item.get("name", "")),
        "date": str(item.get("ownDate") or item.get("date") or "")[:10],
    }
    text = ("# Latest HTB activity, written daily by scripts/update-htb-stats.py.\n"
            "# Shown on the homepage as \"currently hacking\".\n"
            "latest:\n" + "".join(f"  {k}: {json.dumps(v)}\n" for k, v in latest.items()))
    if ACTIVITY_YAML.exists() and ACTIVITY_YAML.read_text(encoding="utf-8") == text:
        print("activity: unchanged")
        return False
    print(f"activity: {latest['type']} {latest['name']} ({latest['date']})")
    if not dry_run:
        ACTIVITY_YAML.write_text(text, encoding="utf-8")
    return True


def update_yaml(values, dry_run):
    text = STATS_YAML.read_text(encoding="utf-8")
    changed = False
    for key, value in values.items():
        pat = re.compile(r'(- \{ key: "' + re.escape(key) + r'",\s*value: ")([^"]*)(")')
        m = pat.search(text)
        if not m or m.group(2) == str(value):
            continue
        text = pat.sub(lambda mm: mm.group(1) + str(value) + mm.group(3), text, count=1)
        print(f"{key}: {m.group(2)!r} -> {value!r}")
        changed = True
    if not changed:
        print("No stat changes detected.")
    elif dry_run:
        print("(dry run - not writing)")
    else:
        STATS_YAML.write_text(text, encoding="utf-8")
    return changed


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--debug", action="store_true", help="print raw JSON per endpoint")
    args = ap.parse_args()

    token = os.environ.get("HTB_API_TOKEN")
    if not token:
        sys.exit("HTB_API_TOKEN is not set")

    cache, values = {}, {}
    for key, (endpoint, path) in ENDPOINTS.items():
        try:
            if endpoint not in cache:
                cache[endpoint] = fetch(endpoint, token)
                if args.debug:
                    print(f"== {endpoint}\n{json.dumps(cache[endpoint])[:2000]}")
            val = dig(cache[endpoint], path)
        except Exception as e:  # leave stats untouched on any failure
            sys.exit(f"{key}: failed ({type(e).__name__}: {e}); no changes made")
        if not isinstance(val, int) or val < 0:
            sys.exit(f"{key}: unexpected value {val!r}; no changes made")
        values[key] = val

    # Level: optional. Never fail the run over it, and never move it backwards.
    basic = cache.get(ENDPOINTS["machines"][0], {}).get("profile", {})
    level = find_level(basic) if isinstance(basic, dict) else None
    if level is None:
        print("level: no level field in the profile response; left as is. "
              "Profile keys: " + ", ".join(sorted(basic)) if isinstance(basic, dict) else "level: profile missing")
    else:
        cur = current_value("level")
        if cur is None or not cur.isdigit() or level >= int(cur):
            values["level"] = level
        else:
            print(f"level: API says {level}, below the current {cur}; left as is")
    update_yaml(values, args.dry_run)
    update_activity(token, args.dry_run)


if __name__ == "__main__":
    main()
