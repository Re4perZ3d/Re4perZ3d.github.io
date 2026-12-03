---
aliases: ["/writeups/sherlock-crown-jewel-2/"]
title: "HTB Sherlock — Crown Jewel 2"
date: 2026-12-03
side: "blue"
summary: "Detecting NTDS.dit dumping via ntdsutil, using Chainsaw and Sigma to hunt a bulk event-log export, then correlating Volume Shadow Copy service events with Application-log entries to trace the dump step by step."
tags: ["dfir", "htb-sherlock", "active-directory", "ntds-dit", "chainsaw", "sigma"]
---
A Windows event-log Sherlock centered on one of the most critical Active Directory attacks: dumping the `NTDS.dit` database — the file that holds every domain account's password hash — via the built-in `ntdsutil` utility.

## Approach

**Hunt first with Sigma rules.** Chainsaw against the full Sigma event-log ruleset is the fastest way to surface known-bad patterns without manually paging through thousands of events:

```bash
chainsaw hunt --mapping ~/Downloads/chainsaw/mappings/sigma-event-logs-all.yml \
  --sigma ~/Downloads/chainsaw/sigma/ --rule ~/Downloads/chainsaw/rules/ *.evtx
```

**Then dump everything to structured JSON** for `jq` filtering, since the hunt output alone doesn't carry full context:

```bash
chainsaw dump --json *.evtx > events.json
chainsaw dump --jsonl *.evtx > events.jsonl
```

**Find when the box started running.** The System channel's service-start events (Event ID 7036, state `running`) establish a baseline timeline and flag the Volume Shadow Copy service coming up — `ntdsutil` relies on VSS to snapshot the live, locked `NTDS.dit` file:

```bash
cat events.jsonl | jq '.Event | select(.System.Channel == "System")' | less
cat events.jsonl | jq '.Event | select(.System.Channel == "System" and .System.EventID == 7036 and .EventData.param2 == "running") | .EventData.param1'
cat events.jsonl | jq '.Event | select(.System.Channel == "System" and .System.EventID == 7036 and .EventData.param2 == "running") | .EventData.param1' | grep -i shadow
```

**Pivot to the Application log for the actual dump path.** VSS-related activity logs under `Application`, Event ID 327 — filtering those events and aligning timestamps against pairs of Event IDs 327/325 locates the `ntds.dit` output path itself:

```bash
cat events.jsonl | jq '.Event | select(.System.Channel == "Application" and .System.EventID == 327)'
cat events.jsonl | jq '.Event | select(.System.Channel == "Application" and .System.EventID == 325)' -c | grep -i ntds.dit | jq . -r
```

**Confirm the tool.** The `Provider_attributes` field under the same Application-log events carries the source process name, cross-referenced against the staging/dump temp path:

```bash
cat events.jsonl | jq '.Event | select(.System.Channel == "Application")' -c | grep -i ntds.dit | grep dump_tmp | jq . | less -S
```

**Enumerate who the attacker checked.** `ntdsutil` and its use of `ntdsutil`-adjacent group enumeration shows up as Security-log Event ID 4799 (a security-enabled local group membership was enumerated):

```bash
cat events.jsonl | jq '.Event | select(.System.Channel == "Security" and .System.EventID == 4799)' -c | grep ntdsutil | jq .EventData.TargetUserName | sort -u
```

## Core techniques

| Technique | Purpose |
| --- | --- |
| Chainsaw + Sigma | Fast, rule-driven first pass over raw `.evtx` files |
| `jq` filtering on dumped JSON | Pivot across Event IDs and channels precisely |
| VSS service-start correlation | Explain *why* `ntdsutil` needs the Volume Shadow Copy service |
| Event ID 4799 enumeration | Identify which accounts/groups the attacker checked around the dump |

## Defensive lessons

- `ntdsutil` invoking a snapshot-and-copy of `NTDS.dit` is one of the highest-value detections an AD environment can have — alert on the Application-log Event ID 325/327 pair appearing together outside of planned backup windows.
- Sysmon process-creation logging for `ntdsutil.exe` and `vssadmin.exe` closes the gap that pure built-in Windows event logs leave (they show the *effect* via VSS/Application events, not necessarily the originating process command line).
- A Sigma-rule-driven hunt (Chainsaw or equivalent) should be a standard first triage pass on any suspected AD compromise — it surfaces known attack patterns in seconds instead of hours of manual log review.
