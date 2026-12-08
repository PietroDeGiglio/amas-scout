import os, json, pathlib, hashlib
files=[]
for root in ['js','css','fonts','vendor','assets']:
    for p in sorted(pathlib.Path(root).rglob('*')):
        if p.is_file(): files.append(p.as_posix())
files=['./','index.html','manifest.webmanifest']+files
h=hashlib.sha1()
for f in files[1:]: h.update(open(f,'rb').read())
tpl=open('tools/sw.template.js',encoding='utf-8').read()
open('sw.js','w',encoding='utf-8').write(tpl.replace('/*ASSETS*/[]', json.dumps(files, indent=1)).replace('/*HASH*/', h.hexdigest()[:10]))
print(len(files))
