import pyarrow.parquet as pq, pyarrow.compute as pc, pyarrow as pa, json, re, pandas as pd, pyarrow.csv as pcsv
from kw import KW
ids=pcsv.read_csv('box.csv',parse_options=pcsv.ParseOptions(newlines_in_values=True,invalid_row_handler=lambda r:'skip'),convert_options=pcsv.ConvertOptions(include_columns=['ImageID']))['ImageID']; print('box',len(ids))
t=pq.read_table('oi.parquet',columns=['ImageID','Subset','Title','Author','OriginalLandingURL','License','OriginalSize','Rotation'])
t=t.filter(pc.or_(pc.is_in(t['ImageID'],ids.combine_chunks() if hasattr(ids,'combine_chunks') else ids),pc.not_equal(t['Subset'],'train'))); print('avail',t.num_rows)
low=pc.utf8_lower(t['Title']); neg=r'(portrait|wedding|selfie|army|soldier|troops|marine|navy|president|minister|conference|meeting|school|students|football|soccer|concert|food|lunch|dinner|menu|restaurant|beer|stamp|\bmap\b|flag|airline|boeing|airbus|a320|747|train |locomotive|\bbus\b|\bcar\b|motor|bird|lizard|frog|monkey|gorilla|elephant|zebra|giraffe|lion|flower|orchid|butterfly|museum|hotel room|airport|children|\bkids|girl|boy|\bman\b|woman|women|people|festival|dance|workshop|embassy|ambassador|refugee|protest|cat\b|dog)'
good=r'(view|panorama|sunset|sunrise|landscape|lake|mount|falls|beach|island|castle|temple|old town|valley|ruins|national park|harbou?r|bay|coast|canyon|desert|skyline|mosque|cathedral|monastery|river|village|fort)'
nm=pc.match_substring_regex(low,neg); gm=pc.match_substring_regex(low,good); out={}
for c,ks in KW.items():
    L=ks.split('|'); fr=[]
    for i,k in enumerate(L):
        m=pc.and_(pc.match_substring_regex(low,r'(^|[^a-z])'+re.escape(k)+r'([^a-z]|$)'),pc.invert(nm)); d=t.append_column('g',gm).filter(m).to_pandas(); d['k']=k; d['r']=i; fr.append(d.sort_values(['g','OriginalSize'],ascending=False,kind='stable').head(16 if i<len(L)-1 or len(L)<3 else 30))
    d=pd.concat(fr).drop_duplicates('ImageID'); 
    if len(d)<12:
        k=L[-1]; m=pc.match_substring_regex(low,r'(^|[^a-z])'+re.escape(k)); e=t.append_column('g',gm).filter(m).to_pandas(); e['k']=k; e['r']=99; d=pd.concat([d,e.head(40)]).drop_duplicates('ImageID')
    out[c]=d.head(90)[['ImageID','Subset','Title','Author','OriginalLandingURL','License','Rotation','k']].to_dict('records')
json.dump(out,open('oi_c.json','w'),ensure_ascii=False); n={c:len(v) for c,v in out.items()}; print(sum(n.values()),sorted(n.items(),key=lambda x:x[1])[:40])
