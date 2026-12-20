"""Pack local extracts of HYG v4.1, Stellarium Modern and GeoNames. See CREDITS.md."""
import csv
import io
import json
from pathlib import Path
import zipfile

src = Path('.cache')
out = Path('public/assets')


def pack(name, data):
    print(name, len(data))
    (out / (name + '.json')).write_text(json.dumps(data, ensure_ascii=False, separators=(',', ':')))


figures = {}
for entry in json.loads((src / 'culture.json').read_text())['constellations']:
    name = entry['common_name']
    figures[entry['id'].split()[-1]] = [name['native'], name.get('byname', name['english']), entry['lines']]
needed = {hip for _, _, lines in figures.values() for line in lines for hip in line}
stars = []
with (src / 'hyg.csv').open() as f:
    for s in csv.DictReader(f):
        hip = int(s['hip'] or -int(s['id']))
        mag = float(s['mag'])
        if hip and (mag <= 6.7 or hip in needed):
            stars.append([hip, round(float(s['ra'])*15, 5), round(float(s['dec']), 5),
                          mag, round(float(s['ci'] or .5), 2), s['proper'], s['con']])
            needed.discard(hip)
print('Missing HIP identifiers:', needed)
pack('stars', sorted(stars, key=lambda a: a[3]))
pack('figures', figures)
cities = []
with zipfile.ZipFile(src / 'cities.zip').open('cities15000.txt') as f:
    for row in io.TextIOWrapper(f):
        a = row.split('\t')
        if a[7] != 'PPLX':
            cities.append((int(a[14]), [a[1], a[8], float(a[4]), float(a[5]), a[17]]))
pack('cities', [c for _, c in sorted(cities, reverse=True)])
