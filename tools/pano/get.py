import json,urllib.request,sys,os
UA={'User-Agent':'DrinkWaterDemo/1.0 (https://github.com/sen66star/Drink-Water)'}; g=lambda u:urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=300).read(); os.makedirs('src',exist_ok=True)
for k in sys.argv[1:]:
    f=json.loads(g(f'https://api.polyhaven.com/files/{k}')); t=f['tonemapped']; print(k,t['size']//1024//1024,'MB',flush=True)
    if not os.path.exists(f'src/{k}.jpg'): open(f'src/{k}.jpg','wb').write(g(t['url']))
    h=f['hdri']['1k']['hdr']; 
    if not os.path.exists(f'src/{k}.hdr'): open(f'src/{k}.hdr','wb').write(g(h['url']))
