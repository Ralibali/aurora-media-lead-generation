"""Bygg den lokala sökfilen från Livsmedelsverkets kalkylblad. Kräver openpyxl."""
from pathlib import Path
import sys
import re
from openpyxl import load_workbook

rows = iter(load_workbook(sys.argv[1], read_only=True, data_only=True).active.values)
version = next(rows)[0]
assert re.fullmatch(r'Livsmedelsverkets livsmedelsdatabas version \d{4}-\d{2}-\d{2}', version)
assert "100 gram" in next(rows)[0]
header = next(rows)
columns = ["Livsmedelsnummer", "Livsmedelsnamn", "Gruppering", "Energi (kcal)", "Protein (g)",
           "Kolhydrater, tillgängliga (g)", "Fett, totalt (g)", "Fiber (g)", "Salt, NaCl (g)",
           "Sockerarter, totalt (g)", "Tillsatt socker (g)", "Summa mättade fettsyror (g)",
           "Järn, Fe (mg)", "Kalcium, Ca (mg)", "Vitamin D (µg)", "Vitamin B12 (µg)",
           "Vitamin C (mg)", "Magnesium, Mg (mg)", "Kalium, K (mg)", "Alkohol (g)"]
indices = [header.index(col) for col in columns]
lines = [version]
ids = set()
for row in rows:
    fields = [row[i] for i in indices]
    assert fields[0] and fields[0] not in ids and fields[1]
    ids.add(fields[0])
    assert all(v is None or isinstance(v, (int, float)) for v in fields[3:]), fields
    lines.append('\t'.join('' if v is None else ' '.join(str(v).split()) for v in fields))
assert len(ids) > 2500
output = Path(__file__).resolve().parents[1] / 'src/halsa/livsmedel.tsv'
output.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(version, len(ids))
