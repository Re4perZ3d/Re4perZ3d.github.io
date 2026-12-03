---
aliases: ["/writeups/sherlock-baggage/"]
title: "HTB Sherlock — Baggage"
date: 2026-12-03
side: "blue"
summary: "A registry-hives-only KAPE triage collection is enough to trace an insider from a downloaded file-search tool, through a password-manager and VPN-config folder sweep, to a network-share pillage staged and zipped for exfiltration — using ShellBag last-viewed times as the real timeline, not file-system timestamps."
tags: ["dfir", "htb-sherlock", "windows-forensics", "shellbags", "registry-forensics", "insider-threat"]
---
A registry-only Windows forensics Sherlock. No event logs, no MFT, no USN Journal — just NTUSER.DAT and UsrClass.dat hives for two accounts, and that turns out to be enough to reconstruct a full insider data-theft timeline through ShellBags and UserAssist alone.

## Executive summary

The handout is a small KAPE triage collection containing only registry hives (`NTUSER.DAT`, `UsrClass.dat`, and their transaction logs) for the `admin`, `steve`, and `Default` profiles, plus the KAPE console and copy logs. From user-activity artifacts in `steve`'s hives, the attacker downloaded a zip containing the **Everything** file-search utility, used it to hunt for sensitive data, browsed the victim's `OT Station 3 internal VPN`, `Engineers Tab`, and `OnePassword MasterPass` folders, then pillaged the network share `\\Prod-ns-2\prodshare` (a `Construction 2027` folder holding `Dam Construction Engineer Plans.zip`). The data was staged into `C:\Users\steve\Pictures\a`, compressed to `a.zip`, and the archive was opened at **07:34:30 on 2025-09-03** — the moment that marks exfiltration prep.

## Evidence and triage

- `ConsoleLog.txt` and `CopyLog.csv` show KAPE ran at **2025-09-03 07:53 UTC** from `C:\Windows\Temp\KAPE\KAPE` as `admin`, targeting `RegistryHivesUser`. 18 files were copied; 12 were locked and required deferred copy.
- `steve`'s profile was created at **07:02:47** — everything inside it falls within the incident window by definition.
- UserAssist shows `gkape.exe` run by `admin` at 07:50:47 — that's the collection itself, not attacker activity.

### Preparing the hives

The hives were dirty (locked at collection time), so transaction logs had to be replayed before parsing — otherwise the most recent ShellBag entries are missing entirely:

```bash
python3 -m venv venv && venv/bin/pip install regipy click tabulate
for n in admin.ntuser steve.ntuser admin.usrclass steve.usrclass; do
  venv/bin/regipy-process-transaction-logs $n -p $n.LOG1 -s $n.LOG2 -o $n.clean
done
```

```
Recovered 96 dirty pages  (admin NTUSER)
Recovered 171 dirty pages (steve NTUSER)
Recovered 61 dirty pages  (admin UsrClass)
```

`steve`'s `UsrClass.dat.LOG1` is 0 bytes, which makes `regipy` raise a magic-number error on it — the hive is still fully usable with `LOG2` alone.

## Investigation

### Identifying the compromised account

Both `admin` and `steve` have `\\Prod-ns-2\prodshare` in their TypedPaths, but only `steve`'s UserAssist shows the attacker's own tooling (`everything.exe`, run from a Temp-extracted zip) and an Edge launch at 07:25:08. Every piece of ShellBag evidence for the actual data collection lives in `steve`'s hives — `admin`'s activity is limited to a 2025-09-01 software install and the 07:50 KAPE run, making it the responder's account, not the attacker's.

### Download and search utility

ShellBags show `Downloads\1.zip` (created 07:25:48, 1,870,028 bytes), browsed into `Temp1_1.zip\1\Everything-1.4.1.1028.x64.zip`. UserAssist confirms execution:

```
2025-09-03 07:26:57  ...\Temp1_Everything-1.4.1.1028.x64.zip\everything.exe  (run count 1)
```

### Sensitive folders in Documents

ShellBag **last-viewed** times for the folders the attacker walked:

| Folder | Last viewed (UTC) |
| --- | --- |
| `Documents\OnePassword MasterPass` | 07:28:49 |
| `Documents\Engineers Tab` | 07:29:34 |
| `Documents\OT Station 3 internal VPN` | 07:31:05 |

**Trap:** the folders' own file-system *accessed* time (07:11:50 for the VPN folder) is when the *victim* last touched it normally. The attacker's own access is the ShellBag last-viewed time — conflating the two gives the wrong answer.

### Network share pillage

TypedPaths and ShellBags (both hives) record the share and the archive pulled from it:

```
\\Prod-ns-2\prodshare                                                       last viewed 07:32:27
\\Prod-ns-2\prodshare\Construction 2027                                     last viewed 07:34:04
\\Prod-ns-2\prodshare\Construction 2027\Dam Construction Engineer Plans.zip last viewed 07:34:04
```

The dam-construction year (2027) is inferred from the folder name itself — the zip's own contents aren't in this handout.

### Staging and compression

At 07:32:54 the attacker opened `Pictures`, created `Pictures\a` at 07:33:16, and the ShellBags show the three stolen folders staged inside it before a final compressed `a.zip` (created 07:34:24, 15,644,193 bytes):

```
My Computer\Pictures\a                     created 07:33:16
My Computer\Pictures\a.zip                 created 07:34:24  modified 07:34:26  last viewed 07:34:30
  \a\OnePassword MasterPass
  \a\OT Station 3 internal VPN
  \a\Engineers Tab
```

## Timeline (UTC, 2025-09-03)

| Time | Event |
| --- | --- |
| 07:02:47 | `steve` profile created |
| 07:25:48 | `Downloads\1.zip` created |
| 07:26:57 | `everything.exe` executed from the extracted zip |
| 07:28:49 | `OnePassword MasterPass` folder browsed |
| 07:29:34 | `Engineers Tab` folder browsed |
| 07:31:05 | `OT Station 3 internal VPN` folder browsed |
| 07:32:27 | Network share `\\Prod-ns-2\prodshare` opened |
| 07:33:16 | Staging folder `Pictures\a` created |
| 07:34:04 | `Dam Construction Engineer Plans.zip` opened on the share |
| 07:34:24 | `Pictures\a.zip` created |
| 07:34:30 | `a.zip` last viewed — exfil archive accessed |
| 07:50:47 | `gkape.exe` run by `admin` — triage collection begins |

## Rabbit holes

- **The `admin` account** shares some of the same TypedPaths entries and has its own UserAssist activity, but it's all attributable to the 2025-09-01 install and the later KAPE run — it's the responder, not the attacker.
- **File-system times vs. ShellBag last-viewed times.** For the folder-browsing and archive-access tasks, the correct answer is the ShellBag last-viewed timestamp (when the attacker actually interacted with the item), not the file's own created/modified/accessed stamps. A first submission using the file-system accessed time for the final archive access was rejected; the ShellBag last-viewed time was correct.
- **Empty `regipy` plugin output on `UsrClass.dat`.** The stock `regipy` plugins return nothing useful against `UsrClass.dat` — ShellBags specifically needed a dedicated parser rather than the general-purpose registry plugin set.

## MITRE ATT&CK mapping

| Tactic | Technique | ID | Where in this case |
| --- | --- | --- | --- |
| Execution | User Execution: Malicious File | T1204.002 | `everything.exe` run from the downloaded zip |
| Discovery | File and Directory Discovery | T1083 | Everything search + Explorer browsing of Documents |
| Credential Access | Unsecured Credentials: Credentials In Files | T1552.001 | `OnePassword MasterPass` folder targeted |
| Collection | Data from Network Shared Drive | T1039 | `\\Prod-ns-2\prodshare` Construction 2027 plans |
| Collection | Data Staged: Local Data Staging | T1074.001 | `C:\Users\steve\Pictures\a` |
| Collection | Archive Collected Data: Archive via Utility | T1560.001 | `Pictures\a.zip` |

## Core techniques

| Technique | Purpose |
| --- | --- |
| `regipy-process-transaction-logs` | Replay dirty hive transaction logs so recent entries aren't missing |
| ShellBag parsing (both `UsrClass.dat` and `NTUSER.DAT`) | Recover folder-browsing history, including network shares |
| UserAssist | Confirm execution of attacker-brought tooling |
| TypedPaths | Cross-reference manually-typed Explorer/Run paths against ShellBag evidence |

## Defensive lessons

- Block or alert on execution of file-search/recon tools (Everything and similar) launched from `%TEMP%` or zip-extracted paths via application control.
- Don't store password-manager master credentials or VPN configuration files in plain, discoverable folders under `Documents`.
- Restrict and audit access to high-value network shares (least privilege, SMB access logging) so bulk reads of engineering/construction data raise alerts on their own.
- Monitor for archive creation inside ordinary user-profile directories (`Pictures`, `Downloads`) followed by any outbound transfer — that pattern alone is a strong staging-for-exfil signal.
- Collect more than just registry hives during initial triage — MFT, USN Journal, and event logs would have let this case be confirmed directly rather than inferred from ShellBags and UserAssist alone.
