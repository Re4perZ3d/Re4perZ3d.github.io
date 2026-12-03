---
aliases: ["/writeups/sherlock-takedown/"]
title: "HTB Sherlock — TakeDown (SOC)"
date: 2026-12-03
side: "blue"
summary: "Network-forensics triage of a PCAP: a VBS downloader pulls a PowerShell stage which drops AutoHotkey.exe as a loader for a DarkGate RAT payload, identified by TLSH against VirusTotal."
tags: ["dfir", "htb-sherlock", "network-forensics", "wireshark", "darkgate", "soc"]
---
A Hack The Box Sherlock built around a single PCAP: reconstruct a malware-delivery chain in Wireshark from the initial VBS download through to RAT callback, using protocol hierarchy stats, TCP stream following, and object export.

## Scenario

A SOC analyst is handed a capture of suspicious traffic and needs to answer: what was downloaded, from where, what did it drop, and what is it.

## Investigation

**Finding the initial download.** Wireshark's *Protocol Hierarchy* stats show SMB2 traffic in the capture, which is unusual enough to be worth checking first — it leads straight to a `.vbs` file pulled from `escuelademarina.com`.

Following that stream confirms:
- Domain: `escuelademarina.com`
- Associated IP: `165.22.16.55`
- Script name: `AZURE_DOC_OPEN.vbs`

**Chasing the second stage.** Following the TCP stream of the VBS traffic and searching for `PowerShell` turns up the next hop — a PowerShell one-liner that reaches out to:

```
badbutperfect.com/nrwncpwo
```

**Isolating the payload fetch.** Filtering on GET requests narrows the noise:

```swift
http && http.request.method == GET
```

Following that traffic shows the attacker-controlled host handing over `AutoHotkey.exe` — a legitimate, signed automation binary being abused as a loader, a common technique to get past naive AV allow-listing on binary reputation alone.

**The actual malware.** The AutoHotkey loader's own payload comes from a second URL on the same host:

```
http://badbutperfect.com/jvtobaqj
```

...saved on disk as `script.ahk`. Exporting it from Wireshark (**File → Export Objects → HTTP → jvtobaqj**) and submitting the hash to VirusTotal returns a TLSH match and a consistent detection name across engines: **DarkGate**.

**Identifying the victim traffic.** Filtering on POST requests (`http && http.request.method == POST`) finds the infected host's own outbound HTTP, which carries its user-agent string:

```
Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36
```

The same POST request carries the C2 callback IP the RAT phones home to.

## Core techniques

| Technique | Purpose |
| --- | --- |
| Protocol hierarchy statistics | Spot anomalous traffic (SMB2) as the initial lead |
| TCP stream following | Trace the download chain stage by stage |
| HTTP method filtering | Separate payload delivery from victim C2 traffic |
| File → Export Objects | Pull the actual malware binary out of the capture |
| TLSH / VirusTotal | Identify the malware family from a fuzzy hash |

## Defensive lessons

- VBScript and `.vbs` attachments from mail or web downloads are still a live initial-access vector — mail gateways and EDR should flag VBS execution outside of known-good automation.
- Living-off-trusted-binaries (AutoHotkey here, but the pattern generalizes to any signed scripting/automation tool) defeats reputation-only allow-listing; behavior-based detection on what the binary does, not just what it is, catches this.
- DarkGate is a commodity loader-as-a-service family — a TLSH/VirusTotal match on an unknown binary during triage is a fast, cheap first step before deeper reversing.
