#!/usr/bin/env python3
"""HUB RJ: remove PII from public assets; never distribute applicant names or original submissions."""
import base64,gzip,json,re
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'portal/data'
pfile=DATA/'projects.json'
original=json.loads(pfile.read_text(encoding='utf8'))
expected=json.loads((DATA/'official-results.json').read_text(encoding='utf8'))['official_count']
assert len(original)==expected
names={p['applicant'].strip() for p in original if p.get('applicant')}
# Reprocess also when the canonical file is already sanitized; guard every derived artifact.
# One reintroduced applicant name must be removed too, not only a full legacy dataset.
def clean(obj):
 if isinstance(obj,list):return [clean(i) for i in obj]
 if isinstance(obj,dict):return {k:clean(v) for k,v in obj.items() if k.lower() not in ('applicant','fullsummary','full_summary','cpf','email_solicitante','telefone_solicitante')}
 if isinstance(obj,str):
  for n in names:
   if n in obj:obj=obj.replace(n,'[identificação pessoal omitida]')
 return obj
def writejson(path,obj,pretty=False):
 path.write_text(json.dumps(obj,ensure_ascii=False,indent=2 if pretty else None,separators=None if pretty else (',',':'))+'\n',encoding='utf8')
safe=clean(original)
writejson(pfile,safe,True)
# Standalone vitrine embeds a separate gzip/base64 array: scrub both copies.
hfile=ROOT/'portal/vitrine.html'
html=hfile.read_text(encoding='utf8')
pat=re.compile(r'(<script[^>]*id="encoded-data"[^>]*>)(.*?)(</script>)',re.S)
m=pat.search(html)
assert m, 'Embedded showcase not found'
embedded=json.loads(gzip.decompress(base64.b64decode(m.group(2).strip())))
assert len(embedded)==expected
encoded=base64.b64encode(gzip.compress(json.dumps(clean(embedded),ensure_ascii=False,separators=(',',':')).encode('utf8'),mtime=0)).decode('ascii')
hfile.write_text(html[:m.start(2)]+encoded+html[m.end(2):],encoding='utf8')
# Review artifacts should not publish original participant narratives.
for path in (ROOT/'docs').glob('revisao-editorial*.json'):
 o=json.loads(path.read_text(encoding='utf8'))
 writejson(path,{'date':o.get('date'),'source_commit':o.get('source_commit'),'full_editorial_reviews':o.get('full_editorial_reviews',[]),'privacy_notice':'Excertos dos projetos originais removidos do repositório público.'},True)
# Old encoded cards may contain the same metadata.
legacy=DATA/'cards.txt'
if legacy.exists():
 raw=legacy.read_text(encoding='utf8').strip()
 try: legacydata=json.loads(gzip.decompress(base64.b64decode(raw)))
 except Exception as e:raise RuntimeError('Unable to validate legacy card archive') from e
 legacy.write_text(base64.b64encode(gzip.compress(json.dumps(clean(legacydata),ensure_ascii=False,separators=(',',':')).encode('utf8'),mtime=0)).decode('ascii')+'\n',encoding='utf8')
# Rebuild index deterministically from the sanitized canonical base.
INDEX_FIELDS=('id','title','city','area','sector','phase','status','problem','solution','difference','market','stage','mission','officialResult')
writejson(DATA/'projects-index.json',[{key:p.get(key) for key in INDEX_FIELDS} for p in safe])
# Never leave a name in published noncompressed files.
for path in [pfile, DATA/'projects-index.json']:
 raw=path.read_text(encoding='utf8')
 assert all(name not in raw for name in names)
print(json.dumps({'total':len(safe),'applicant_names_removed':len(names),'raw_full_summaries_removed':len(original),'vitrine_embedded':len(embedded)},ensure_ascii=False))
