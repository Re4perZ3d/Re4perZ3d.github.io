---
aliases: ["/writeups/sherlock-bumblebee/"]
title: "HTB Sherlock — Bumblebee"
date: 2026-12-03
side: "blue"
summary: "A phpBB forum's SQLite database and access logs reveal a full compromise chain: leaked LDAP bind credentials in the config table, an admin session hijacked from a second IP, and a full database backup pulled straight off the web root."
tags: ["dfir", "htb-sherlock", "web-forensics", "sqlite", "phpbb", "ldap"]
---
A web-application forensics Sherlock built around a compromised **phpBB** forum: a SQLite database export and the web server's access log are enough to reconstruct how the attacker moved from a forum account to a full database exfiltration.

## Evidence

- `phpbb.sqlite3` — the forum's full database export
- `access.log` — the web server's request log for the same window

## Investigation

**Mapping the users.** Starting with the obvious table:

```sql
sqlite> SELECT user_id, username, user_email, user_ip FROM phpbb_users;
```

**Who posted what, from where.** Joining posts to their authors surfaces the registered accounts and their source IPs:

```sql
sqlite> SELECT phpbb_posts.post_id, phpbb_posts.post_time, phpbb_posts.poster_ip,
phpbb_users.username, phpbb_posts.post_subject
FROM phpbb_posts
INNER JOIN phpbb_users ON phpbb_posts.poster_id = phpbb_users.user_id;
```

```
1|1681296980|10.255.254.2|admin|Welcome to phpBB3
2|1681832510|10.255.254.2|rsavage001|Introduction Randy Savage
9|1682425042|10.10.0.78|apoole1|Hello Everyone
```

Two distinct source IPs matter here: **10.255.254.2** (the admin's normal workstation) and **10.10.0.78** (a second host that later shows up doing admin-panel activity).

**The leaked credential.** phpBB's own config table stores its LDAP integration settings — including the bind password, in plaintext:

```sql
sqlite> SELECT * FROM phpbb_config WHERE config_name LIKE 'ldap_%';
```

```
ldap_base_dn   | OU=Forela,DC=forela,DC=local
ldap_password  | Passw0rd1
ldap_server    | 10.10.0.11
ldap_uid       | sAMAccountName
ldap_user      | CN=phpbb-admin,OU=Service,OU=Forela,DC=forela,DC=local
```

The `phpbb-admin` service account's LDAP bind password sitting in a web-readable config table is the kind of lateral-movement foothold that turns a forum compromise into a domain problem.

**Confirming the admin-panel abuse.** The `phpbb_log` table (joined to usernames) shows a clean audit trail of admin actions — and the account doing them:

```sql
sqlite> SELECT log_id, phpbb_users.username, log_ip,
datetime(log_time, 'unixepoch'), log_operation, log_data
FROM phpbb_log
INNER JOIN phpbb_users ON phpbb_log.user_id = phpbb_users.user_id;
```

The `phpbb-admin` account authenticates from **10.255.254.2** early on, then — critically — authenticates again from **10.10.0.78** on a later date, followed within minutes by a new admin account being created (`LOG_USERS_ADDED`) and, shortly after, a **full database backup** (`LOG_DB_BACKUP`).

**Confirming it on the wire.** `access.log`, filtered to the second source IP's session, shows exactly that sequence of requests play out in the admin control panel (`/adm/index.php?...&i=acp_database&mode=backup`), ending in the backup file itself being pulled directly off the webroot:

```
GET /adm/index.php?...i=acp_database&mode=backup HTTP/1.1  200
GET /store/backup_1682506471_dcsr71p7fyijoyq8.sql.gz HTTP/1.1  200
```

The attacker authenticated as the admin from a second IP, minted themselves a persistent admin account, then walked out with the entire forum database as a `.sql.gz` download.

## Core techniques

| Technique | Purpose |
| --- | --- |
| SQLite joins across `phpbb_posts`/`phpbb_users` | Map accounts to their source IPs |
| `phpbb_config` LDAP query | Surface a plaintext service-account credential |
| `phpbb_log` audit trail | Confirm admin-session hijack and the actions taken with it |
| `access.log` correlation | Confirm the database backup was actually downloaded, not just queued |

## Defensive lessons

- Never store LDAP (or any) bind credentials in an application's own database in plaintext — even an "admin-only" config table is one SQLi or backup-file leak away from being read.
- A single admin account authenticating from two different source IPs close together in time is a cheap, high-value detection — session-binding to IP/device fingerprint, or at minimum alerting on it, would have caught this immediately.
- Admin-panel database backup actions (`acp_database&mode=backup`) should be rare and alertable events on their own, especially when followed by the resulting file being fetched over plain HTTP from the web root.
