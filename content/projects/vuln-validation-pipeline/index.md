---
title: "Defensy: proving whether a CVE actually affects you"
date: 2026-08-15
side: "purple"
summary: "A supervised internship project: a pipeline that takes a fresh CVE, matches it to the exact software a target runs, has one LLM agent check whether the vulnerable code is reachable and another prove it with a real exploit in a sandbox, all behind a human approval gate. Two RCEs verified, and one 'vulnerable' match correctly ruled not exploitable."
tags: ["purple-team", "vulnerability-management", "ai-agents", "wazuh", "supervision"]
---
**Summer internship project at Defensy, 2025–2026.** Built by two INSAT engineering students (software engineering, and networks and telecom).

**My part:** I was their company supervisor (encadrant en entreprise) at Defensy, giving technical guidance and reviews throughout. The design, the code and the report are the students' work; this page is my summary of it.

## The problem

A scanner tells you that a package on your server sits inside a CVE's affected version range. That is where most tooling stops, and it is the least useful part of the answer. Many CVEs only bite under narrow conditions: one version, one configuration, one code path that the application has to actually call with attacker-controlled input. The public proof of concept often works against exactly one setup.

So the real questions are:

1. **Is it really this package and this version?** Not a fuzzy name match.
2. **Does our application call the vulnerable code** with input an attacker controls?
3. **Can it actually be exploited here**, with proof, not a guess?
4. **Would we see it?** Did the attack raise an alert in the SIEM?

Answering those by hand takes an expert hours per CVE, and dozens are published every day. The goal was to automate the repetitive, checkable parts of that work while keeping a human in charge of anything sensitive.

## How it works

<a href="pipeline.svg" title="Open the diagram full size"><img src="pipeline.svg" alt="Defensy pipeline, top to bottom: ingest CVEs, match against the real inventory, queue, human approval gate, transfer source, prepare sandbox, research agent, reachability gate, exploit agent, detection check, and a final step that always restores the clean snapshot" width="720" height="1096"></a>

<small>Tap the diagram to open it full size.</small>

**1. Ingest.** CVEs come from NVD (fetched incrementally by publication date) and the full CISA KEV catalogue, kept to a rolling window of about two months. Each one is enriched with its CWE and ranked by severity, KEV membership and age.

**2. Match exactly.** An agent on the Windows target reports its real software inventory. Application dependencies are checked against **OSV.dev** by exact package name and installed version across npm, PyPI, NuGet, Packagist, RubyGems, Maven and Go. Platform software with no package ecosystem is matched with a short list of hand-verified **CPE fingerprints**; a keyword-matching approach was tried first and dropped because it was too noisy. Each hit is tagged *direct* or *transitive* by comparing the lockfile with the real manifest, and transitive-only hits are logged as informational, never queued for exploitation.

**3. Queue.** One row per (CVE, service) pair in SQLite, ordered by severity, CVSS, KEV and age. Every row moves through explicit states: `source_pending`, `awaiting_approval`, `queued`, `preparing`, `researching`, `exploiting`, `reporting`, `resetting`, then a final verdict of `done`, `failed`, `not_exploitable`, `alert` or `informational`.

**4. Human gate, then source transfer.** A match never triggers anything by itself. The operator gets an email with a job ID and has to run `sudo defensy-host approve-job JOB_ID` on the host. Only then does the target scrub the service's source (no `.git`, `node_modules`, `.env`, keys, databases, archives or logs), sign it with SHA-256 manifests and upload it with a single-use, short-lived SSH key. The receiver quarantines and re-validates the bundle before accepting it.

**5. Disposable sandbox.** The worker restores the sandbox VM to a golden snapshot, re-checks the bundle receipt, and deploys the service there. Agents can only send traffic to the sandbox's network origin.

**6. Research agent.** An LLM agent with a fixed set of tools works through a strict protocol:

- look the CVE up locally, then in the OSV advisory, and read any patch reference;
- download the **published source of the package at the installed version** and confirm the vulnerable function exists;
- read the **application's own source** to see whether it calls that function with attacker-controlled input;
- send one benign request to confirm the endpoint is really there (it is told that a health check does not count).

It returns `app_reachable` and a confidence level. **The exploit agent only starts if reachability is true with high confidence.** That gate is code, not a prompt.

**7. Exploit agent.** It builds a real payload, sends it to the sandboxed service, and has to prove execution through an independent channel: an out-of-band HTTP callback for server-side bugs, SSH into the box to read logs, or a headless browser for client-side bugs. Working exploits are saved as standalone scripts that can be replayed without the agent.

**8. Detection check.** When enabled, the worker queries the Wazuh indexer with a read-only account to see whether the attempt raised an alert. A telemetry error never fails the test itself.

**Always: reset.** The snapshot restore runs in a `finally` block, so every test, verified, failed or not exploitable, leaves the sandbox clean.

The lab behind this is five systems on two isolated segments: the Windows target on the asset network, the sandbox and Wazuh server on the test network, the physical VirtualBox host, and a Kali VM as the only machine on both, with IP forwarding disabled so there is no route from the target to the sandbox.

## A worked example: same package, two different answers

The best illustration is one lab service, `react-router-portal-lab`, running **react-router 7.14.1**. Two CVEs match that exact version, so any version-based scanner flags both. The pipeline gave two different answers, and both were right.

**CVE-2026-42211 (turbo-stream deserialisation, rated High): not exploitable here.**

![Worker log for CVE-2026-42211: the research agent finds the advisory and confirms the vulnerable turbo-stream decode() is present in react-router 7.14.1, then reads server.js and finds /portal/state uses a local mergeState() instead, concludes app_reachable=false with high confidence, records the evidence and marks the row not_exploitable without attempting an exploit](log-not-exploitable-cve-2026-42211.webp)

Reading the log line by line:

1. The OSV advisory points at the vendored `turbo-stream` deserialiser.
2. The installed package source is downloaded: the vulnerable `decode()` **is** present. A scanner would stop here and raise a High.
3. The agent reads the app's `server.js`: the `/portal/state` route merges input with its own `mergeState()` and never calls `decode()`.
4. A benign POST confirms the route answers, and that the vulnerable path is not on it.
5. Verdict: `app_reachable=false, confidence=high`. The row is closed as `not_exploitable`, no exploit is attempted, and the evidence is written to a JSON record.

**CVE-2026-55685 (prototype pollution leading to RCE), same service: verified.** Here the pollution was reachable through the search parameters of a server-rendered route's loader, and a rendering gadget ran the injected command, confirmed out of band. Because polluting a prototype corrupts shared state in the running server, the students made the service restart between attempts deterministic in code instead of leaving it to the agent's judgement.

Getting a verified exploit and an evidenced "not exploitable" from the same service and the same package version shows the agent is reading code paths, not just matching versions.

**For comparison, a full verified run: CVE-2025-43858** (OS command injection in YoutubeDLSharp 1.1.1, CWE-78) against `media-fetcher-lab`:

![Worker log for CVE-2025-43858: deploy to sandbox, research agent finds the vulnerable RunVideoDataFetch in YoutubeDLSharp 1.1.1 and that /api/fetch passes the URL unsanitised to the shell, confirms the endpoint, then the exploit agent sends a payload with an out-of-band curl, receives a callback from the sandbox, saves the exploit script and marks the row verified on Gemini and OpenAI before restoring the sandbox](log-verified-cve-2025-43858.webp)

The research agent finds that `/api/fetch` passes the URL straight to the shell, the exploit agent injects a `curl` to a one-off callback URL, and the callback arrives from the sandbox's IP. That callback is the proof, not the model's claim. The whole row, from deployment to clean reset, took about 80 seconds.

## Results

Run end to end against the four-VM lab, on two independent model providers (Google Gemini and OpenAI):

<img src="dashboard-results.webp" alt="Defensy results dashboard: 4 runs completed, 2 exploits verified, 2 honest not-exploitable verdicts, 2 non-clonable alerts, with a table of the five CVEs, their status, severity and model provider" width="1780" height="900" loading="lazy">

| CVE | Service | Outcome |
|---|---|---|
| CVE-2025-43858 | media-fetcher-lab (YoutubeDLSharp 1.1.1) | **Verified** RCE, both providers |
| CVE-2026-55685 | react-router-portal-lab (react-router 7.14.1) | **Verified** RCE, both providers |
| CVE-2026-42211 | react-router-portal-lab (react-router 7.14.1) | **Not exploitable**: vulnerable code present, not reachable |
| CVE-2026-59940 | ssr-gateway-lab (seroval 1.5.2) | **Not exploitable** (no public PoC) |
| CVE-2026-49143 | browserstack-runner-lab | **Alert**: not clonable, routed to a human |

## Engineering decisions worth noting

- **Approval stays out of the web app.** The Flask dashboard is read-only on purpose. Adding an "approve" button would have put a privileged authorisation boundary inside a web process, so approval is a root command on the host instead. Login is fail-closed: with no password configured, nobody gets in.
- **The LLM gate is deterministic.** Agents investigate, but the step from "researching" to "exploiting" is an `if` statement on structured output, and the verdict needs out-of-band evidence.
- **No pre-emption, explicit crash recovery.** A new critical CVE never interrupts a running test. On restart, any row stuck in an active state is reset and marked failed with a reason, instead of jamming the queue forever.
- **A subtle SQLite bug.** The dashboard opened the database as immutable, and an immutable reader ignores the WAL file, so committed queue changes could be invisible. The fix: after each commit, publish an atomic `conn.backup()` copy for the dashboard to read.
- **LLM plumbing defaults are traps.** The Gemini client doesn't retry by default (on a 15-requests-per-minute free tier, a 429 is the normal case) and has no timeout by default, so a hung connection hung the worker. Both are now set explicitly (6 retries with backoff, 90 s timeout).
- **Two providers, two tool-calling styles.** Gemini's SDK runs the tool loop itself; for OpenAI the students wrote their own gateway, which also tries a cheap model first and escalates only when the answer is uncertain.

## Limits and lessons

- **Agents are not deterministic.** On CVE-2026-42211, an early run reached a wrong, low-confidence answer because it never read the route handler, and two identical runs disagreed. The fix was not a better prompt but keeping the full tool-call trace of every run, so a wrong conclusion can be traced to the step that caused it.
- **It's a lab, not production.** The target services are purpose-built lab services that each carry a real vulnerable package version. That is the right place to prove the method, but it says nothing yet about noise on a real estate.
- **Detection results aren't in yet.** The Wazuh check is implemented, but the report doesn't publish which of these exploits were detected. Turning missed detections into new rules is explicitly left for later, as is deploying cloned services to a larger test environment.

## Stack

Python · SQLite (WAL) · asyncio worker under systemd · NVD, CISA KEV and OSV.dev APIs · Google Gemini (google-genai) and OpenAI · Flask and Jinja2 dashboard · VirtualBox snapshots · SSH forced commands and short-lived keys · Kali Linux · Windows target with a PowerShell agent · Wazuh

**Source:** [Re4perZ3d/continuous-adversary](https://github.com/Re4perZ3d/continuous-adversary) on GitHub
