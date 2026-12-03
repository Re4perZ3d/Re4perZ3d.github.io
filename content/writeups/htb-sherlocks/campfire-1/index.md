---
aliases: ["/writeups/sherlock-campfire-1/"]
title: "HTB Sherlock — CampFire-1"
date: 2026-12-03
side: "blue"
summary: "Chaining Windows Prefetch parsing with Event Viewer to catch Rubeus running a Kerberoasting attack against an Active Directory environment, with the full artifact trail from execution evidence to Kerberos service-ticket requests."
tags: ["dfir", "htb-sherlock", "active-directory", "kerberoasting", "prefetch", "windows-forensics"]
---
A beginner-friendly Active Directory attack-analysis Sherlock that chains two artifact types — Prefetch and Windows Event Logs — to confirm a Kerberoasting attack end to end.

## Skills exercised

- Active Directory attack analysis
- Timeline creation
- Kerberoasting-specific log analysis
- Windows Event Log analysis
- Windows forensics / multi-artifact chaining

## Investigation

**What Prefetch tells you.** Prefetch files speed up launching frequently-run applications, but forensically they're gold: they record *that* a given executable ran, *when*, *how many times*, and *which files/paths* it touched during execution. `PECmd` by Eric Zimmerman is the standard parser:

```powershell
PECmd.exe -d "path-to-prefetch-files" --csv . --csvf outputfilename.csv
```

The resulting CSV is then analyzed in Timeline Explorer. Running `PECmd` directly against a specific prefetch file confirms the binary and its run timestamp:

```powershell
.\PECmd.exe -f "C:\Users\Bayrem Bane\Desktop\Triage\Workstation\2024-05-21T033012_triage_asset\C\Windows\prefetch\RUBEUS.EXE-5873E24B.pf"
```

That's `RUBEUS.EXE` — confirmed on disk and confirmed executed.

**Why Rubeus matters.** Rubeus is a well-known post-exploitation tool for Kerberos-based attacks in Active Directory. Its relevant capabilities here:

- **Kerberoasting** — requesting TGS (service) tickets for accounts with a Service Principal Name set, then cracking them offline to recover the service account's plaintext password.
- **Pass-the-Ticket (PTT)** — injecting a captured Kerberos ticket directly into a session.
- **Ticket renewal / Overpass-the-Hash** — minting new tickets from a valid TGT or an NTLM hash.
- **S4U (Service-for-User)** — requesting tickets on behalf of another user.

**Confirming it on the wire.** The Security event log shows the matching activity: **Event ID 4769 (A Kerberos service ticket was requested)** — the actual Kerberoasting request hitting the domain controller — alongside **Event ID 4104** (PowerShell Script Block Logging), which in this case captures a benign `Write-Host PowerShellV5ScriptBlockLogging` test line confirming script block logging itself was active and capturing attacker tooling.

Chaining Prefetch execution evidence (Rubeus ran, at this time) with Event ID 4769 (a TGS request happened) ties the tool directly to the attack technique, rather than relying on either artifact alone.

## Core techniques

| Technique | Purpose |
| --- | --- |
| `PECmd` Prefetch parsing | Confirm execution of Rubeus and its run timestamp |
| Timeline Explorer | Correlate parsed Prefetch output against the rest of the incident timeline |
| Event ID 4769 | Confirm Kerberos TGS requests consistent with Kerberoasting |
| Event ID 4104 | Confirm PowerShell Script Block Logging coverage for the session |

## Defensive lessons

- Kerberoasting leaves a very specific, cheap-to-detect signature: a burst of Event ID 4769 requests for RC4-encrypted tickets (or unusual ticket-encryption downgrades) against multiple SPNs in a short window from one account.
- Prefetch retention (even just 7-day default) is often the only *execution* evidence left behind once an attacker cleans up their own binaries — don't overlook it in favor of event logs alone.
- Managed Service Accounts (gMSA) with randomized, rotated passwords remove the payoff from Kerberoasting entirely for the accounts that use them — a stronger mitigation than detection alone.
