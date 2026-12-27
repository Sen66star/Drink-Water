import duckdb,json,reverse_geocoder as rg,collections
c=duckdb.connect(); c.execute("LOAD httpfs; LOAD spatial; SET threads=16; SET memory_limit='5GB'; SET enable_progress_bar=false")
u="read_parquet('https://api.panoramax.xyz/data/geoparquet/panoramax.parquet')"
c.execute(f"""create table h as select p.id,p.bbox.xmin lon,p.bbox.ymin lat,p.license,p.datetime dt,p."panoramax:horizontal_pixel_density" d,p."pers:interior_orientation".camera_model cam,p.collection col,p.assets,p.providers,p.instance.name inst from {u} p where p."pers:interior_orientation".field_of_view=360 and p."panoramax:horizontal_pixel_density">=20""")
print(c.execute("select count(*) from h").fetchall(), c.execute("select cam,count(*) n,max(d) from h group by 1 order by 2 desc limit 40").fetchall())
R=c.execute("""with a as (select *,row_number() over(partition by round(lat*200),round(lon*200) order by d desc,hash(id)) k from h) select * from a where k=1""").fetchall(); N=[x[0] for x in c.description]
O=[dict(zip(N,r)) for r in R]; g=rg.search([(o['lat'],o['lon']) for o in O])
for o,q in zip(O,g): o['cc']=q['cc']; o['place']=q['name']+','+q['admin1']; o['dt']=str(o['dt']); o['a']={('hd' if '/hd' in x['href'] or x['title']=='HD picture' else x['title'] if False else 'thumb' if 'thumb' in x['href'] else 'sd'):x['href'] for x in o.pop('assets')}; o['by']=', '.join(p['name'] for p in o.pop('providers') or [] if p.get('name'))
json.dump(O,open('hq.json','w'),ensure_ascii=False); print(len(O),collections.Counter(o['cc'] for o in O).most_common())
