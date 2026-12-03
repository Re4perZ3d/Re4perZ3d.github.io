---
aliases: ["/writeups/sherlock-whisper/"]
title: "HTB Sherlock — Whisper"
date: 2026-12-03
side: "blue"
summary: "Registry hive, Prefetch, MFT and USN Journal analysis trace an attacker from initial foothold through credential extraction to an SMB share pillage and anti-forensic self-cleanup — using five different Eric Zimmerman tools in sequence."
tags: ["dfir", "htb-sherlock", "windows-forensics", "registry-forensics", "mft", "usn-journal"]
---
A full-spectrum Windows disk-forensics Sherlock: registry hives, Prefetch, the MFT and the USN Journal are chained together to reconstruct credential theft and lateral-movement prep on a compromised host.

## Host identification from the registry

Loading the **SYSTEM** hive in Registry Explorer:

- Hostname: `\CurrentControlSet\Control\ComputerName\ComputerName`
- Network interface configuration: `\ControlSet001\Services\Tcpip\Parameters\Interfaces`
- Timezone setting: `TimeZoneInformation` (also under `SYSTEM`)

Loading the **SECURITY** hive:

- The machine's Security Identifier (SID): `Policy\Accounts`

## Credential extraction tooling

The obvious guess for "what tool extracted credentials" is Mimikatz by reputation alone — but the actual evidence trail runs through Prefetch, not assumption:

```powershell
.\PECmd.exe -d 'C:\Users\Bayrem Bane\Desktop\Whisper\C\Windows\prefetch' > .\Results\prefetch_result.txt
```

Parsing every Prefetch file at once surfaces the real tool that ran and extracted credentials, with its exact execution timestamp — the correct, artifact-backed answer rather than the first guess.

**When was it downloaded?** The MFT, parsed with `MFTECmd`, carries file creation timestamps that pin down exactly when the credential-extraction tool first landed on disk — more reliable here than Prefetch's own first-run time, since Prefetch only records execution, not download.

## Second-stage recon: scanning the domain controller

**Finding the download URL.** Browser history (Edge/Chromium `History` SQLite database) is where the next pivot shows up — the attacker downloaded a domain-controller-scanning script from a specific URL, recovered by querying the `urls` table directly (a web-based SQLite viewer works fine for a quick look without needing to install tooling):

```
https://sqliteviewer.app/#/History/table/urls
```

**The script's full path.** Browser download-history entries (same database, `downloads` table) give the full local path the script was saved to, in the format `<drive>:\...\filename`.

**When it was deleted.** The USN Journal — the filesystem's own change log — records file-deletion events even after the file itself is gone:

```powershell
.\MFTECmd.exe -f 'C:\Users\Bayrem Bane\Desktop\Whisper\C\$Extend\$J' --csv .\Results --csvf USNJOURNAL_DETECTION.csv
```

Parsing `$J` (the USN Journal's actual data stream) surfaces the exact deletion timestamp for the scanning script — the attacker tried to clean up, but the journal still has the record.

## Lateral-movement staging: ShellBags

**The shared file accessed.** ShellBags — the registry artifact that records folder-view state for Explorer, including for network and removed paths — hold the name of a shared file the attacker browsed to, even after the share itself is no longer mounted:

```powershell
./SBECmd.exe -d "C:\Users\Bayrem Bane\Desktop\Whisper\C\Users\Alpha\AppData\Local\Microsoft\Windows" --csv .\Results --csvf alpha_shell_bags.csv
```

## Core techniques

| Technique | Purpose |
| --- | --- |
| Registry Explorer (SYSTEM/SECURITY hives) | Host identity: hostname, network config, timezone, SID |
| `PECmd` (Prefetch) | Confirm which tool actually ran, and when |
| `MFTECmd` on `$MFT` | File creation timestamps — when something first landed on disk |
| Browser history SQLite | Recover download URLs and local save paths |
| `MFTECmd` on `$J` (USN Journal) | Recover deletion events for files the attacker tried to remove |
| `SBECmd` (ShellBags) | Recover evidence of network share browsing after the share is unmounted |

## Defensive lessons

- An attacker deleting a file is not the end of the trail — the USN Journal routinely outlives the file it describes and should be a standard part of any Windows triage collection.
- Don't let a "likely" tool guess (Mimikatz, because it's the famous one) substitute for actually parsing Prefetch; this case specifically rewards checking rather than assuming.
- ShellBags persisting evidence of removed/unmounted network shares is a reminder that "the share is gone now" does not mean the access history is gone with it.
