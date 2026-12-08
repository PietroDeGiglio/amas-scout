"""Aggiunge una partita all'archivio pubblico: python -I tools/add_match.py <file.json>
Copia il file in data/matches/ e rigenera data/matches/index.json."""
import json, sys, pathlib, shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
DIR = ROOT / 'data' / 'matches'

def summary(m):
    us = them = 0
    sets, score, over = [], {'us': 0, 'them': 0}, False
    target = lambda n: 15 if n == 5 else 25
    for e in m['events']:
        if e['type'] == 'setStart':
            score, over = {'us': 0, 'them': 0}, False
        elif e['type'] == 'point' and not over:
            score[e['side']] += 1
            hi, diff = max(score.values()), abs(score['us'] - score['them'])
            if hi >= target(len(sets) + 1) and diff >= 2:
                over = True
                sets.append(dict(score))
                us += score['us'] > score['them']; them += score['them'] > score['us']
    return us, them

for src in sys.argv[1:]:
    m = json.load(open(src, encoding='utf-8'))
    assert m.get('events') and m.get('players') and m.get('meta'), f'{src}: non è una partita AMAS Scout'
    name = pathlib.Path(src).name
    shutil.copyfile(src, DIR / name)
    print('aggiunta', name)

index = []
for f in sorted(DIR.glob('*.json')):
    if f.name == 'index.json':
        continue
    m = json.load(open(f, encoding='utf-8'))
    us, them = summary(m)
    index.append({'file': f.name, 'id': m['id'], 'date': m['meta'].get('date'), 'opponent': m['meta'].get('opponent'),
                  'league': m['meta'].get('league'), 'us': us, 'them': them})
index.sort(key=lambda x: x['date'] or '', reverse=True)
json.dump(index, open(DIR / 'index.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print(len(index), 'partite in archivio')
