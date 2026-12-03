---
aliases: ["/writeups/sherlock-operation-blackout-2025/"]
title: "HTB Sherlock — Operation Blackout 2025: Smoke & Mirrors"
date: 2026-12-03
side: "blue"
summary: "A Windows defense-evasion case study: PowerShell history logging disabled, Defender selectively turned off, AMSI patched in memory, LSA protection removed via registry, and the box rebooted into Safe Mode to finish the job unseen."
tags: ["dfir", "htb-sherlock", "windows-forensics", "defense-evasion", "amsi", "powershell"]
---
A forensic incident writeup covering a multi-stage Windows defense-evasion chain. The operation earns its name — "Smoke & Mirrors" — from how consistently the attacker worked to blind the exact telemetry that would otherwise have caught them.

## Case summary

During investigation of suspicious activity on a compromised Windows host, analysis of the PowerShell and Sysmon event logs uncovered a staged attack: command-history logging disabled, Windows Defender selectively weakened, AMSI patched in memory, LSA protection stripped via the registry, and the host rebooted into Safe Mode with Networking — a mode most EDR agents don't run in.

## Artifacts analyzed

- `Microsoft-Windows-PowerShell.evtx`
- `Microsoft-Windows-PowerShell/Operational.evtx`
- `Microsoft-Windows-Sysmon/Operational.evtx`

## Attack timeline & findings

### 1. PowerShell command history logging disabled

```powershell
Set-PSReadlineOption -HistorySaveStyle SaveNothing
```

Stops the PowerShell console from persisting command history to disk — obscures the trail of everything run afterward.

### 2. Windows Defender protections disabled

```powershell
Set-MpPreference -DisableIOAVProtection $true -DisableEmailScanning $true -DisableBlockAtFirstSeen $true
```

Selectively turns off scanning of downloaded files, email scanning, and Defender's cloud-based early-detection feature — chosen to weaken Defender without triggering the loud, fully-off alert a wholesale disable would.

### 3. AMSI bypassed via in-memory patch

A PowerShell script embeds a C# class that `DllImport`s `kernel32.dll`, locates `AmsiScanBuffer` inside `amsi.dll`, and overwrites its prologue with:

```asm
31 C0   ; xor eax, eax
C3      ; ret
```

`AmsiScanBuffer` now unconditionally returns clean — AMSI is effectively disabled, and nothing PowerShell-based will be scanned for the rest of the session.

### 4. LSA protection disabled via registry key

```
HKLM\SYSTEM\CurrentControlSet\Control\Lsa\RunAsPPL = 0
```

Found by searching the PowerShell Operational log for `reg add` activity (the same registry-set event also shows up as Sysmon Event ID 13 — Registry value set). Turning off `RunAsPPL` removes LSASS's protected-process designation, clearing the way for credential-dumping tools like Mimikatz to read LSASS memory freely.

### 5. System boot modified to Safe Mode with Networking

```
bcdedit.exe /set safeboot network
shutdown /r /t 0
```

Most AV/EDR agents don't load in Safe Mode, so forcing a reboot into it gives the attacker a security-blind environment to finish whatever persistence or cleanup is left.

## Key indicators of compromise

| Type | Value |
| --- | --- |
| PowerShell | `Set-PSReadlineOption -HistorySaveStyle SaveNothing` |
| PowerShell | `Set-MpPreference -DisableIOAVProtection...` |
| PowerShell | AMSI patch targeting `AmsiScanBuffer` |
| Registry Key | `HKLM\SYSTEM\CurrentControlSet\Control\Lsa\RunAsPPL = 0` |
| CMD | `bcdedit.exe /set safeboot network` |

## Recommendations

1. Enable and monitor **Script Block Logging** (Event ID 4104) and **Module Logging** — both survive `SaveNothing` history tampering since they're a separate logging path.
2. Use **Sysmon Event ID 1** to track suspicious process creation around the timeline above.
3. Alert specifically on:
   - `bcdedit` invocations setting `safeboot`
   - Registry writes to `RunAsPPL`
   - `Set-MpPreference` calls and AMSI-patch shellcode patterns in PowerShell logs
4. Deploy EDR that either monitors inside Safe Mode or explicitly detects Safe Mode being triggered as a defense-evasion step (a legitimate admin rarely has a reason to force it via `bcdedit` + immediate reboot).

## Defensive lessons

This chain is a reminder that "Defender is on" isn't a binary fact worth trusting at face value — `Set-MpPreference` lets an attacker turn off the specific features that matter to them while leaving the rest looking normal. Script Block Logging and Sysmon registry/process telemetry are what actually survive this kind of selective blinding; command-history logs alone are not.
