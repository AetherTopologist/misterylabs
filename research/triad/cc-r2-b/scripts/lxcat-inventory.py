"""Summarize an LXCat 'processes' page (saved HTML text) into a metadata inventory.
Metadata only (database descriptions, references, process labels and thresholds). No cross-section values.
Usage: python3 lxcat-inventory.py inventory.txt > lxcat-inventory.md
"""
import re, sys
t = open(sys.argv[1]).read()
heads = [(m.start(), m.group(1)) for m in re.finditer(r'(Biagi|IST-Lisbon|Itikawa|Phelps) (?:\(transcription[^)]*\) |database )PERMLINK', t)]
out = ["# LXCat process inventory (metadata only)\n", "Retrieved from nl.lxcat.net, set_processes step, species e + N2, O2, H2O, CO2; databases Biagi, IST-Lisbon, Itikawa, Phelps. No cross-section values are reproduced (LXCat redistribution policy).\n"]
for i, (pos, name) in enumerate(heads):
    seg = t[pos: heads[i + 1][0] if i + 1 < len(heads) else len(t)]
    ref = re.search(r'HOW TO REFERENCE : (.*?)(?: SCATTERING CROSS SECTIONS| CONTACT :|$)', seg)
    upd = re.search(r'Updates : (\S+ … \S+)', seg)
    out.append(f"\n## {name}\n")
    if upd: out.append(f"- Updates: {upd.group(1)}")
    if ref: out.append(f"- How to reference (as stated by the contributor): {ref.group(1).strip()[:900]}")
    procs = re.findall(r'(Elastic|Effective|Excitation|Ionization|Attachment) (E \+ (N2|O2|H2O|CO2)\b.*?)(?= (?:Elastic|Effective|Excitation|Ionization|Attachment) E \+ | Data Group| e / |$)', seg)
    rows = {}
    for kind, body, sp in procs:
        label = re.match(r'(E \+ \S+ → [^(|]*(?:\([^)]*\))?)', body)
        thr = re.search(r'E = ([0-9.eE+-]+ eV)', body)
        mr = re.search(r'm/M = ([0-9.eE+-]+)', body)
        txt = body.lower()
        sub = ('rotational' if 'rot' in txt else 'vibrational' if re.search(r'vib|\(v ?=|v=\d', txt) else
               'electronic' if kind == 'Excitation' else '')
        rows.setdefault(sp, []).append((kind, sub, (label.group(1) if label else body[:60]).strip(), thr.group(1) if thr else (('m/M ' + mr.group(1)) if mr else '')))
    for sp in sorted(rows):
        cnt = {}
        for k, s, _, _ in rows[sp]: cnt[(k, s)] = cnt.get((k, s), 0) + 1
        out.append(f"\n### {name} · {sp}: " + ", ".join(f"{k}{'/' + s if s else ''} ×{n}" for (k, s), n in sorted(cnt.items())))
        out.append("\n| kind | class | process | threshold / mass ratio |\n|---|---|---|---|")
        for k, s, l, th in rows[sp]: out.append(f"| {k} | {s} | {l} | {th} |")
print("\n".join(out))
