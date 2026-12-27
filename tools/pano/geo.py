import json,collections,reverse_geocoder as rg
d=json.load(open('a.json')); L=[(k,v) for k,v in d.items() if v.get('coords') and 'outdoor' in v['categories'] and 'pure skies' not in v['categories'] and 'studio' not in v['categories']]
r=rg.search([tuple(v['coords']) for _,v in L]); by=collections.defaultdict(list)
for (k,v),g in zip(L,r): by[g['cc']].append((v.get('download_count',0),k,g['name'],g['admin1'],v['max_resolution'][0]))
for c in by: by[c].sort(reverse=True)
json.dump(by,open('by.json','w'),ensure_ascii=False); print(len(L),len(by),{c:len(x) for c,x in sorted(by.items(),key=lambda x:-len(x[1]))})
