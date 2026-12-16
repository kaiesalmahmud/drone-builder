"""Convert parsed KDE Direct rev2 performance sweeps into thrust-table JSON for the app."""
import json, re, sys
src, dst = sys.argv[1], sys.argv[2]
tables = {}
motor = volt = cells = prop = None
for line in open(src, encoding="utf-8"):
    line = line.rstrip("\n")
    if line.startswith("#####"):
        motor = re.search(r"KDE(\d+)-(\d+)kV", line)
        motor = f"KDE{motor.group(1)}XF-{motor.group(2)}"
        continue
    f = line.split("|")
    if len(f) < 16:
        continue
    try:
        thr = float(f[3])
    except ValueError:
        continue
    if f[1].strip():
        m = re.search(r"([\d.]+)V\s*\[(\d+)S\]", f[1]); volt, cells = float(m.group(1)), int(m.group(2))
    if f[2].strip():
        p = f[2]
        m = re.search(r'([\d.]+)"\s*x\s*([\d.]+)\s*(DUAL|TRIPLE)', p)
        d, pitch, ed = m.group(1), m.group(2), m.group(3)
        prop = f"KDE-CF{d.replace('.', '')}-{'DP' if ed == 'DUAL' else 'TP'}"
        cur = {"motor": motor, "prop": prop, "cells": cells, "volt": volt,
               "diam_in": float(d), "pitch_in": float(pitch), "rows": []}
        tables.setdefault(motor, []).append(cur)
    cur["rows"].append({"thr": thr, "A": float(f[4]), "W": float(f[5]), "g": float(f[7]),
                        "rpm": float(f[13]), "Nm": float(f[14])})
out = {"source": "KDE Direct rev2 XLSX performance files (kdedirect.com); 3500 ft elevation, 68-75 F, KDE-UAS125UVC test ESC",
       "rho_test": 1.11, "tables": tables}
json.dump(out, open(dst, "w"), indent=0)
for k, v in tables.items():
    print(k, [(t["prop"], t["cells"], len(t["rows"])) for t in v])
