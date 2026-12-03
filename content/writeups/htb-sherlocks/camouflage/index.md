---
aliases: ["/writeups/sherlock-camouflage/"]
title: "HTB Sherlock — CAMouflage"
date: 2026-12-03
side: "blue"
summary: "A cracked-software installer disguised as Mastercam X9 drops a heavily variable-obfuscated batch script; Prefetch, the MFT, browser history and the Security event log reconstruct the download, and the \"echo trick\" deobfuscates the script itself without ever running it."
tags: ["dfir", "htb-sherlock", "windows-forensics", "batch-deobfuscation", "mft", "prefetch"]
---
A Windows disk-image Sherlock centered on a pirated-software lure: a fake "Mastercam X9 full crack" installer that drops a batch script deliberately written to resist casual reading.

## Evidence

A triage image of `C:\`, including `$MFT`, `$LogFile`, `$Secure_$SDS`, user profile folders, and the usual `Windows`/`ProgramData` trees.

## Triage

**Browser & download history.** Before touching Eric Zimmerman's tools, the Edge `History` SQLite database (parsed with `SQLECmd`) gives the fastest overview of what the victim actually downloaded and browsed:

```powershell
.\SQLECmd.exe -f "...\Edge\User Data\Default\History" --csv "C:\Users\medba\Desktop\Sherlock"
```

This dumps Chromium downloads, history visits, and keyword searches in one pass — confirming the victim searched for and downloaded a Mastercam X9 "crack" installer.

**Confirming execution and timing via Prefetch.** `PECmd` against the suspicious executable's prefetch entry nails down exactly when it ran and what it touched:

```powershell
.\PECmd.exe -f "...\Windows\Prefetch\DOWNLOAD MASTERCAM X9 FULL CR-C7EFFD46.pf"
```

Key output:

```
Created on:        2025-06-21 10:35:58
Last run:           2025-06-21 18:35:47
Other run times:    2025-06-21 18:34:19
Run count:           2
```

The files-referenced list inside the same Prefetch record is the real payoff — it shows the binary touching a cluster of oddly-named temp files under `AppData\Local\Temp`, each flagged by the parser as a keyword hit:

```
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\MYSQL.WP5       (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\AUTHORIZATION.WP5 (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\LOCK.WP5        (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\ART.WP5         (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\ROMANIA.WP5     (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\PLAY.WP5        (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\REFUGEES.WP5    (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\RUNNER.WP5      (Keyword: True)
USERS\ADMINISTRATOR\APPDATA\LOCAL\TEMP\GBA.WP5         (Keyword: True)
```

A batch of unrelated-English-word-named `.WP5` files dropped together in Temp, all referenced by the same install run, is the installer's actual payload staging — the real "crack" never shipped the tool the victim thought they were getting.

## Deobfuscating the dropped script

The dropped batch file is heavily obfuscated with layered `%variable%` substitution — the kind of obfuscation where tracing by hand quickly becomes impractical. Four viable approaches, from fastest to most auditable:

**Method 1 — the "echo trick" (fastest, no scripting needed).** `cmd.exe` resolves every `%var%` substitution *before* executing a line, regardless of what that line actually does. So: copy the `.bat` into an isolated VM (never run the real one), prefix every action line (`tasklist`, `findstr`, `copy`, `start`, `set /p`, `choice`, `ping`) with `echo`, leave `Set X=Y` lines untouched, and run it. `cmd.exe` prints every line **fully resolved** with zero manual variable tracing.

**Method 2 — text-editor find & replace.** Extract every `Set X=Y` line into a lookup table, then regex-replace `%VarName%` → value across the file. This script in particular uses double indirection (one variable built from another, for its AutoIt3.exe branch), so multiple passes are needed until no tokens matching the table remain. Watch for native environment variables like `%TEMP%` — those are never redefined by a `Set`, so leave them as-is.

**Method 3 — CyberChef.** A chained "Find / Replace" recipe, one block per variable, is slower to set up than Method 1 but keeps a clean, shareable audit trail of every substitution applied.

**Method 4 — just read the Security event log.** The easiest option on a live/forensic system: Windows itself resolves every `%var%` and logs the **final, fully-substituted command line** in Event ID 4688 (process creation). No manual decoding required at all — if Security auditing for process creation with command-line logging is enabled, this single event beats all three manual methods above.

## Core techniques

| Technique | Purpose |
| --- | --- |
| `SQLECmd` on Edge History | Fast overview of what was searched for and downloaded |
| `PECmd` Prefetch parsing | Confirm execution, timing, and every file/path touched |
| Batch-script deobfuscation (4 methods) | Recover the attacker's real logic from `%var%`-obfuscated code |
| Event ID 4688 (command-line logging) | Skip manual deobfuscation entirely when available |

## Defensive lessons

- Cracked-software installers remain one of the most reliable initial-access vectors precisely because the victim *expects* something unusual to happen (an installer bypassing a license check) and so is primed to ignore warning signs.
- Enabling command-line auditing for Event ID 4688 is cheap and pays for itself the moment you need to deobfuscate a batch or PowerShell dropper — it does the deobfuscation for you, logged in plaintext, as it happens.
- A batch of odd, unrelated-word-named files dropped together into `%TEMP%` by one process is a solid heuristic signature on its own, independent of what the files actually do — worth a generic detection rule regardless of the specific malware family.
