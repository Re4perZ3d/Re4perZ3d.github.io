---
aliases: ["/writeups/sherlock-phantomring/"]
title: "HTB Sherlock — PhantomRing"
date: 2026-12-03
side: "blue"
summary: "Reverse-engineering a non-stripped Linux ELF backdoor that uses io_uring for its own file and network I/O specifically to dodge EDR hooks on classic syscalls, recovering its C2 port, sleep interval, and full command set from strings and disassembly."
tags: ["dfir", "htb-sherlock", "reverse-engineering", "linux", "io_uring", "edr-evasion"]
---
A Linux binary-analysis Sherlock: a single ELF agent, reverse-engineered with nothing but `file`, `strings`, and `objdump`, reveals both its functionality and the specific EDR-evasion trick it's built around.

## Triage

```bash
file agent
sha256sum agent
strings -n 4 agent
```

`file` identifies a **non-stripped x86-64 ELF**, dynamically linked against `liburing.so.2` — the symbol table being intact means function names survive, which does most of the reverse-engineering work before a disassembler is even opened. `sha256sum` gives the binary's hash for identification/IOC purposes.

## What `strings` gives up for free

- A literal IP address, `192.168.56.1`, appears directly in the binary — the hardcoded C2 host.
- The import table shows `io_uring_queue_init`, `io_uring_prep_connect`, `io_uring_prep_openat`, and similar calls. **This is the core evasion trick**: the agent performs its own file and network I/O through `io_uring` submission queues instead of classic syscalls like `open()`/`connect()`/`read()`. Many EDR products still hook the classic syscalls or their libc wrappers — an agent that routes everything through `io_uring` instead slips straight past that instrumentation layer.
- `/var/run/utmp` sits next to a `"Logged users:"` string — the agent can enumerate currently logged-in users.
- `"Potential SUID binaries:"` is followed by `/usr/bin` and `/usr/bin/%s` — a built-in SUID-binary discovery feature for local privesc hunting.
- `/proc/%s/maps` and `anon_inode:bpf-map` appear together with `"Killed PID using BPF"` — the agent can enumerate and kill processes via eBPF map introspection, likely as an EDR/monitoring-tool killer.
- Three tracing control paths appear in sequence: `tracing_on`, `set_event`, `current_tracer` — ftrace-disabling logic, read in that order (an assumption about attempt order, not independently verified against the disassembly).
- `/proc/self/exe` sits next to `"Agent will self-destruct"` and `"Unlink failed"` — self-deletion via unlinking its own executable path.
- The full command-dispatch table is laid out as one string block: `get, recv, users, netstat, kick, privesc, sdestruct, killbpf, exit`, followed by `"404 Command not found"` for anything else — **9 valid commands** total. `sdestruct` pairs with the self-destruct message above.

## What only disassembly reveals

Numeric constants passed as immediate values to library calls don't show up in `strings` output — they only appear in the instruction stream:

```bash
objdump -d -M intel --no-show-raw-insn agent | grep -B6 -A2 -E 'call.*<(htons|sleep)@plt>'
```

- Before the call to `htons`: `mov edi,0x115d` — `0x115d` is **4445** in decimal, the C2 port.
- After the failed-connect path closes the socket, before `sleep`: `mov edi,0x78` — `0x78` is **120** seconds, the retry/beacon interval.

Both are easy to verify independently — `python3 -c "print(0x115d, 0x78)"` confirms the conversions, and opening the binary in Ghidra's decompiler and jumping to `main` shows the same `htons(4445)` and `sleep(120)` calls directly in pseudo-C.

## Core techniques

| Technique | Purpose |
| --- | --- |
| `file` + `sha256sum` | Fast binary identification and IOC hashing |
| `strings -n 4` | Bulk-recover hardcoded strings: IPs, paths, command names |
| Import-table inspection | Identify the `io_uring` API as the evasion mechanism |
| `objdump` disassembly around specific `call` targets | Recover immediate-value constants `strings` can't show |
| Ghidra decompilation | Cross-check disassembly findings in readable pseudo-C |

## Defensive lessons

- `io_uring`-based I/O is an increasingly common EDR-evasion technique precisely because kernel-level `io_uring` activity is far less commonly instrumented than classic syscalls — detection coverage needs to extend to `io_uring` submission/completion queue monitoring, not just syscall hooking.
- A non-stripped binary dramatically lowers the cost of analysis for defenders too — this agent's own command set and C2 details were recoverable almost entirely from `strings` and two short `objdump` filters, no full disassembly walkthrough required.
- A hardcoded C2 IP and a fixed, non-randomized beacon interval (120s here) are both weak operational-security choices from the attacker's side — simple network-behavior baselining (periodic outbound connections to a single IP at a near-fixed cadence) would flag this agent in production.
