import duckdb,json
L=[l.strip().split('|') for l in open('z.txt') if l.strip()]; c=duckdb.connect(); c.execute("LOAD httpfs; LOAD spatial; SET threads=16; SET memory_limit='5GB'; SET enable_progress_bar=false")
c.execute("create table z(cc varchar,n varchar,lat double,lon double,r double)"); c.executemany("insert into z values(?,?,?,?,?)",[(a,b,float(x),float(y),float(r)) for a,b,x,y,r in L])
u="read_parquet('https://api.panoramax.xyz/data/geoparquet/panoramax.parquet')"
c.execute(f"""create table h as select z.cc,z.n,p.id,p.bbox.xmin lon,p.bbox.ymin lat,p.license,p.datetime dt,p."panoramax:horizontal_pixel_density" d,p."pers:interior_orientation".camera_model cam,p.collection col,p.assets,p.providers,p.instance.name inst,p.links from {u} p join z on p.bbox.xmin between z.lon-z.r/cos(radians(z.lat)) and z.lon+z.r/cos(radians(z.lat)) and p.bbox.ymin between z.lat-z.r and z.lat+z.r where p."pers:interior_orientation".field_of_view=360 and p."panoramax:horizontal_pixel_density">=15""")
R=c.execute("""with a as (select *,row_number() over(partition by cc,n,round(lat*2000),round(lon*2000) order by d desc,hash(id)) k from h), b as (select *,row_number() over(partition by cc,n order by (d>=24) desc,hash(id)) j,count(*) over(partition by cc,n) c from a where k=1) select * from b where j<=36""").fetchall(); N=[x[0] for x in c.description]
O=[]
for r in R:
    e=dict(zip(N,r)); a={('hd' if '/hd' in q['href'] else 'thumb' if '/thumb' in q['href'] else 'sd' if '/sd' in q['href'] else q['title']):q['href'] for q in e['assets']}; lk={l['rel']:l['href'] for l in e['links']} if e['links'] else {}
    O.append(dict(cc=e['cc'],n=e['n'],id=e['id'],lat=e['lat'],lon=e['lon'],lic=e['license'],dt=str(e['dt']),d=e['d'],cam=e['cam'],inst=e['inst'],a=a,by=', '.join(p['name'] for p in e['providers'] or [] if p.get('name')),via=lk.get('via'),tot=e['c']))
json.dump(O,open('z.json','w'),ensure_ascii=False); import collections
print(len(O)); print(collections.Counter((o['cc'],o['n'],o['tot']) for o in O)); print(O[0])
