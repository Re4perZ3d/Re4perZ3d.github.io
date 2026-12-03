---
aliases: ["/writeups/sherlock-litter/"]
title: "HTB Sherlock — Litter"
date: 2026-12-03
side: "blue"
summary: "A DNS-tunneling exfiltration case: hex-encoded data smuggled out one query at a time inside subdomains of a legitimate-looking domain, decoded back to plaintext with a short Scapy script."
tags: ["dfir", "htb-sherlock", "network-forensics", "dns-tunneling", "scapy", "exfiltration"]
---
A network-forensics Sherlock centered on DNS tunneling — exfiltrating data by encoding it into DNS query names, one of the hardest exfil channels to block outright since every network needs DNS to function.

## Isolating the relevant traffic

Starting from a full packet capture, the first step is narrowing to just DNS (port 53) traffic:

```bash
tcpdump -nr suspicious_traffic.pcap port 53 -w dns.pcap
```

## Decoding the tunnel

The suspicious queries all share a pattern: a long hex-looking label, followed by a consistent suffix domain (`microsofto365.com`) chosen specifically to look legitimate in a quick log scan. A short Scapy script rebuilds the exfiltrated data from the query names:

```python
from scapy.all import *

def is_hex(s):
    """Check if the string consists only of hexadecimal characters."""
    try:
        int(s, 16)
        return True
    except ValueError:
        return False

r = rdpcap('dns.pcap')
with open("output.txt", "w") as myfile:
    c = b""
    for packet in r:
        if packet.haslayer(DNSQR):
            a = packet[DNSQR].qname
            no9 = a[18:]
            b = no9.replace(b'microsofto365.com.', b'')
            if not b or b == c:
                continue
            c = b
            try:
                hex_chars = ''.join(
                    ch for ch in b.decode(errors='ignore')
                    if ch in '0123456789abcdefABCDEF'
                )
                ascii_str = bytes.fromhex(hex_chars).decode('utf-8', errors='ignore')
                myfile.write(ascii_str + '\n')
            except ValueError as e:
                print(f"Error converting hex to ASCII: {e}")
```

Walking through what it's doing:

- `rdpcap('dns.pcap')` loads every packet from the filtered capture.
- Only packets with a DNS Question Record (`DNSQR`) layer are considered — i.e., only the queries, not responses.
- `a[18:]` strips the fixed-length leading portion of the query name that isn't part of the encoded payload.
- The known cover domain (`microsofto365.com.`) is stripped from what's left, isolating just the hex-encoded label.
- Consecutive duplicate labels are skipped (`b == c`) — DNS resolvers retry queries, so naive playback would otherwise duplicate every chunk.
- The remaining hex string is decoded back to its original bytes and written out as plaintext, one tunneled chunk per line.

Running it surfaces a handful of `ValueError`s on malformed/partial labels (retransmissions or truncated queries caught mid-stream), which the `try`/`except` simply skips — the rest of the output reassembles into the exfiltrated plaintext.

## Core techniques

| Technique | Purpose |
| --- | --- |
| `tcpdump` port filtering | Reduce the capture to just the exfil channel |
| Scapy `DNSQR` parsing | Programmatically pull every query name out of the capture |
| Hex-to-ASCII decoding | Reverse the tunnel's own encoding scheme |
| Duplicate suppression | Handle DNS retransmission noise cleanly |

## Defensive lessons

- DNS tunneling detection doesn't need to decode the payload to flag it — query-name entropy, abnormal query volume to a single apex domain, and unusually long labels are all detectable at the DNS resolver or firewall level without full packet decoding.
- A cover domain chosen to resemble a legitimate cloud service (`microsofto365.com` vs. the real `microsoft365.com`) is a classic typosquat trick — DNS sinkholing/allow-listing against a curated list of real vendor domains catches lookalikes that casual review misses.
- Any environment that doesn't inspect or restrict outbound DNS to arbitrary external resolvers is implicitly trusting that DNS will never be used as a covert channel — which, as this case shows, is not a safe assumption.
