---
title: "Improving Threat Intelligence in a SOC"
date: 2025-06-30
side: "intel"
summary: "Final-year project at Tunisia's National Cybersecurity Agency: an open-source SOC pipeline where Wazuh detects, Shuffle extracts IOCs, OpenCTI and VirusTotal enrich them, and a local Mistral 7B drafts the incident report. I deployed and integrated the detection and automation stack."
tags: ["cti", "wazuh", "opencti", "shuffle", "soar", "automation"]
---
**Final-year project (Applied License, Network & Security), 2024–2025**, hosted by **ANCS**, the Tunisian National Cybersecurity Agency. A two-person project with **Koussay Bedoui**, supervised by Mr. Chekib Hantous (ANCS) and Mrs. Rim Bouhouch.

**My part:** I designed the end-to-end workflow and deployed, configured and integrated the SOC stack: Wazuh, Shuffle and OpenCTI on Azure, the Wazuh to Shuffle alert forwarding, the Shuffle enrichment playbook and the OpenCTI connectors. The **CTI Portal dashboard** (Next.js) was developed by my teammate; its code is at [leeeyo/soc-dashboard](https://github.com/leeeyo/soc-dashboard).

## Demo

<video controls muted playsinline preload="none" poster="soc-demo-poster.jpg" width="1280" height="720" style="width:100%;height:auto">
  <source src="soc-demo.mp4" type="video/mp4">
  Your browser can't play this video. <a href="soc-demo.mp4">Download the demo (MP4)</a>.
</video>

90 seconds, recorded on the live lab: the phishing email, the fake CAPTCHA that runs Mimikatz, the Wazuh alert arriving in Shuffle, hash enrichment, triage in the CTI Portal and the AI-drafted incident report.

## The problem

A SIEM alert on its own is a rule name, a host and a severity. Before an analyst can decide anything, they pivot by hand: copy the hash into VirusTotal, search the threat-intel platform, look up the ATT&CK technique, then write the incident up. In a small SOC that manual gathering, not the analysis, is what eats the time. The goal was to automate the alert-to-context path with open-source tools only, so the analyst starts from an enriched incident instead of a raw alert.

## Architecture

![Solution architecture: Wazuh detects, Shuffle orchestrates, OpenCTI enriches, and a custom dashboard with an AI reporting module surfaces it to SOC analysts](soc-architecture.png)

1. **Detect (Wazuh).** Agents on the endpoints ship logs (including Sysmon events) to the Wazuh manager, which raises alerts with host, user, severity and the raw event data.
2. **Forward.** Wazuh's integration block pushes every alert of level 8 or above to a Shuffle webhook as JSON.
3. **Extract (Shuffle).** The playbook parses the alert and pulls out the IOCs: file hashes, URLs, IPs.
4. **Enrich (VirusTotal and OpenCTI).** Shuffle queries VirusTotal for the hash verdict and OpenCTI's GraphQL API for linked threat actors, campaigns and ATT&CK techniques. OpenCTI is fed by the AlienVault OTX, MITRE ATT&CK, CVE and VirusTotal connectors.
5. **Report (local Mistral 7B).** The enriched incident is turned into a prompt and sent to a locally hosted Mistral 7B (GGUF, served by FastAPI and llama-cpp-python), so the incident write-up is generated without sending incident details to an external AI API. (The hash lookups in step 4 do go to VirusTotal.)
6. **Present (CTI Portal).** Alerts, the threat timeline and the AI reports are shown in the dashboard.

**Deployment** was hybrid: Wazuh (manager, indexer, dashboard), Shuffle and OpenCTI (with Elasticsearch, RabbitMQ and MinIO) on Azure VMs, mostly in Docker; the monitored Windows endpoint, the dashboard and the LLM ran locally, the LLM on a GPU machine.

## What I built

**Wazuh to Shuffle forwarding.** Only high-severity alerts trigger automation, which keeps the playbook from drowning in noise:

```xml
<integration>
  <name>custom-shuffle-webhook</name>
  <hook_url>http://SHUFFLE_IP:3001/api/v1/hooks/wazuh_alerts</hook_url>
  <level>8</level>
  <alert_format>json</alert_format>
</integration>
```

**The Shuffle enrichment playbook.** A webhook receives the alert, a regex node captures the SHA256 from the Sysmon hashes field (`SHA256=([A-F0-9]{64})`), with a bash node as a fallback for other formats. The hash then goes to VirusTotal v3, and a curl node posts a GraphQL query to OpenCTI.

![The Shuffle workflow: Wazuh webhook, hash extraction, VirusTotal v3 lookup and an OpenCTI GraphQL query](soc-shuffle-workflow.png)

**OpenCTI.** Deployed with Docker Compose and connected to OTX, MITRE ATT&CK, CVE and VirusTotal feeds, so lookups from Shuffle return context rather than an empty result.

**Wazuh.** Manager, indexer and dashboard installed on Azure with a setup script that also wrote the `ossec.conf` integration and enabled agent registration.

## Testing it against a real attack chain

To evaluate the pipeline we simulated a "fake CAPTCHA" phishing attack against the Windows endpoint:

1. A phishing email links to a fake "confirm you're not a robot" page.
2. The page silently copies a Base64-encoded PowerShell command to the clipboard and asks the user to press Win+R, Ctrl+V, Enter.
3. The PowerShell downloads and runs Mimikatz, which goes after credentials in LSASS.

**What the pipeline caught:**

- The PowerShell stage fired Wazuh rule **900030** ("Executable file dropped in folder commonly used by malware", level 8).
- The Mimikatz run fired rule **199999** ("Mimikatz Usage Detected", level 10), mapped to ATT&CK **T1003 OS Credential Dumping**.
- Both alerts reached Shuffle in near real time; the Mimikatz hash was extracted and checked against VirusTotal and OpenCTI.
- The enrichment chain appears on the dashboard's threat timeline: detection, then the malicious-hash verdict, then the IOC enrichment.

![Threat timeline on the CTI Portal showing a Mimikatz detection, a malicious hash from VirusTotal and an IOC enrichment step](soc-threat-timeline.png)

![Detailed alert view on the CTI Portal: full Sysmon event data, rule details and MITRE mapping for the PowerShell file-drop detection](soc-alert-detail.png)

## What didn't work, and what I learned

- **The LLM reports need guardrails.** Mistral 7B produced well-structured reports, but it also filled gaps with invented details, such as the wrong OS version and a "threat blocked" step that never happened. The lesson: pass the model structured fields, tell it to leave unknowns blank, and keep an analyst review step before a report is trusted.
- **Automated response was designed, not proven.** The playbook was built so that a confirmed-malicious IOC could trigger a Wazuh active response (for example blocking the download IP), but the simulation did not exercise the block end to end.
- **Free feeds limit enrichment.** OpenCTI is only as good as what it ingests; with only open feeds, many lookups come back thin.
- **Detection quality drives everything.** Every loose Wazuh rule that crosses level 8 starts the whole pipeline, so rule tuning matters as much as the automation behind it.

Next steps we identified: infrastructure-as-code (Terraform or Bicep) for the Azure side, a fine-tuned or better-constrained model for reports, and more playbooks beyond hash enrichment.

## Stack

Wazuh · Sysmon · Shuffle (SOAR) · OpenCTI · VirusTotal API · AlienVault OTX · MITRE ATT&CK · Docker · Microsoft Azure · Mistral 7B (GGUF, llama-cpp-python, FastAPI) · Next.js dashboard (teammate)
