"""Publish the municipality-by-municipality matrix, residence first, workplace second."""
import json,re,urllib.request
from datetime import datetime,timezone
from pathlib import Path
from update_jobs_data import fetch_dataset,cube_value

base=Path(__file__).resolve().parents[1]/'data'
target=base/'jobs-pendling.json'
def norm(label):
    label=label.lower().removesuffix(' kommune').replace('å','aa')
    return re.sub('[^a-zæø]','',label).replace('vesthimmerlands','vesthimmerland').replace('brønderslevdronninglund','brønderslev')

def build():
    meta=json.load(urllib.request.urlopen('https://api.statbank.dk/v1/tableinfo/PEND100?lang=da',timeout=50))
    if target.exists() and json.loads(target.read_text())['meta']['sourceUpdated']==meta['updated']:
        print('PEND100 uændret',meta['updated'])
        return
    variables=meta['variables']
    print([(v['id'],v['text'],len(v['values'])) for v in variables])
    home=next(v for v in variables if 'bopæl' in v['text'].lower())
    work=next(v for v in variables if 'arbejdssted' in v['text'].lower())
    sex=next(v for v in variables if 'køn' in v['text'].lower())
    time=next(v for v in variables if v.get('time') or v['id'].lower()=='tid')
    year=max(v['id'] for v in time['values'])
    names=sorted(norm(n) for n in json.loads((base/'jobs-map.json').read_text()))
    assert len(set(names))==98
    def codes(var):
        pairs={norm(v['text']):v['id'] for v in var['values']}
        assert set(names)<=pairs.keys(),set(names)-pairs.keys()
        return [pairs[n] for n in names]
    origins,destinations=codes(home),codes(work)
    sexes=[v['id'] for v in sex['values'] if 'i alt' in v['text'].lower()] or [v['id'] for v in sex['values']]
    assert 1<=len(sexes)<=2
    params={home['id']:'*',work['id']:'*',sex['id']:','.join(sexes),time['id']:year}
    cube=fetch_dataset('PEND100',params)
    dims=cube['dimension']
    fixed={k:next(iter(dims[k]['category']['index'])) for k in dims['id'] if k not in params}
    def count(a,b):
        values=[cube_value(cube,{**fixed,home['id']:a,work['id']:b,sex['id']:c,time['id']:year}) for c in sexes]
        if None in values: return None
        assert all(isinstance(v,(float,int)) and v>=0 and v==int(v) for v in values)
        return int(sum(values))
    matrix=[[count(a,b) for b in destinations] for a in origins]
    assert all(matrix[i][i] and matrix[i][i]>0 for i in range(98))
    known=sum(v for row in matrix for v in row if v is not None)
    print('PEND100',year,'personer med to kendte kommuner',known,'manglende celler',sum(r.count(None) for r in matrix))
    assert 2000000<known<4000000
    payload={'meta':{'dataset':'PEND100','source':'Danmarks Statistik','latestPeriod':year,'unit':'personer','filters':params,
                     'sourceUpdated':meta['updated'],'fetchedAt':datetime.now(timezone.utc).isoformat(),'state':'ok'},
             'keys':names,'matrix':matrix}
    target.write_text(json.dumps(payload,ensure_ascii=False,separators=(',',':'),allow_nan=False)+'\n')

if __name__=='__main__': build()
