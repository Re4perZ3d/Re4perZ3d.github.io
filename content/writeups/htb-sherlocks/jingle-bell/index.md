---
aliases: ["/writeups/sherlock-jingle-bell/"]
title: "HTB Sherlock — Jingle Bell"
date: 2026-12-03
side: "blue"
summary: "Windows' own notification database quietly cached every desktop Slack toast — enough to reconstruct a full insider data-leak conversation, the stolen credential, and the payoff, without ever touching Slack's servers."
tags: ["dfir", "htb-sherlock", "windows-forensics", "sqlite", "insider-threat", "notifications"]
---
A Windows artifact Sherlock that turns an overlooked forensic source — the desktop notification cache — into a full reconstruction of an insider data-leak conversation.

## The artifact

Windows keeps a local SQLite database of every toast notification an app has shown, independent of whether the originating app (Slack, in this case) is still installed or the messages are still on the server:

```
C\Users\Appdata\Local\Microsoft\Windows\Notifications\
  wpndatabase.db
  wpndatabase.db-shm
  wpndatabase.db-wal
  wpnidm
```

Note the `-shm`/`-wal` companion files — SQLite's write-ahead log. Recently-written rows can live in the WAL rather than the main `.db` file, so a tool or query that ignores them will silently miss the newest notifications. Opening the database directly in a GUI browser didn't surface the payload cleanly, so the raw notification payload blob was dumped and post-processed:

```bash
sqlitebrowser C/Users/Appdata/Local/Microsoft/Windows/Notifications/wpndatabase.db
```

```bash
cat torrin_output | sed 's#</toast>#</toast>\n#g'
```

Splitting on `</toast>` turns the single concatenated blob into one readable XML toast per line.

## Reconstructing the conversation

Each toast payload is a Windows Toast XML fragment carrying the sender, channel, and message body. Walking them in timestamp order (the `message=` parameter in the `launch` URI is itself a Slack message timestamp) reconstructs the thread:

1. **First contact** — a generic Slackbot notification confirming the workspace connection works.
2. **The actor appears** — `cyberjunkie` (handle `Cyberjunkie-PrimeTechDev`) accepts an invite to the `PrimeTech Innovations` Slack workspace.
3. **The ask** — in `#forela-secrets-leak`, cyberjunkie asks the victim (`torrin`) whether they've found files related to Forela's oil-extraction plans in Angola.
4. **The handoff** — cyberjunkie sends the password for an archive server, confirms it a second time for clarity ("don't want Forela's IT team to get suspicious"), then provides a Google Drive link to upload the stolen documents and PDFs to.
5. **The payoff** — a final message confirms a payment was sent to a specified bank account "as promised."

The entire exchange — recruitment, the ask, the credential handoff, and the payment confirmation — survives entirely inside a notification cache that has nothing to do with Slack's own retention policy. Deleting messages in Slack, or even uninstalling Slack from the machine, would not have removed this evidence.

## Core techniques

| Technique | Purpose |
| --- | --- |
| `wpndatabase.db` extraction | Recover cached desktop notifications independent of the source app |
| WAL/SHM awareness | Avoid missing the most recent notifications |
| Toast XML parsing | Reconstruct sender, channel, and message content per notification |
| Timestamp-ordered reassembly | Rebuild the conversation thread in sequence |

## Defensive lessons

- Desktop notification caches are an under-monitored forensic goldmine precisely because they're not part of any messaging app's own audit trail or retention policy — insider-threat investigations should include them as a standard artifact.
- Sharing credentials over any chat channel — even one believed to be private or ephemeral — leaves a durable, recoverable local trace on *every* device where notifications were enabled, not just the sender's or the platform's own servers.
- An employee explicitly saying "don't want IT to get suspicious" inside a chat tool is itself a strong behavioral indicator; DLP/insider-threat tooling that can flag conversational intent markers (not just keyword matches on secrets) catches this class of leak earlier.
