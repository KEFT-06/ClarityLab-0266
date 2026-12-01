"""FEBRL benchmark baseline. Entity-disjoint train/test split and candidate recall."""
import csv, json, re, unicodedata, urllib.request, random
from pathlib import Path
from itertools import combinations
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report, confusion_matrix
ROOT=Path(__file__).resolve().parents[1]
def norm(s):
    s=''.join(c for c in unicodedata.normalize('NFD',s.lower()) if not unicodedata.combining(c))
    return re.sub(r'\s+',' ',re.sub(r'[^a-z0-9]+',' ',s)).strip()
def grams(s): return {s[i:i+2] for i in range(len(s)-1)}
def dice(a,b):
    if not a or not b:return 0
    if a==b:return 1
    x,y=grams(a),grams(b)
    return 2*len(x&y)/(len(x)+len(y)) if x or y else 0
def features(a,b):
    n,m=norm(a['name']),norm(b['name']); x,y=norm(a['address']),norm(b['address'])
    return [dice(n,m),dice(x,y),int(bool(n) and n==m),int(bool(x) and x==y),int(not n or not m),int(not x or not y)]
def keys(a):
    n=norm(a['name']); x=norm(a['address']); out=set()
    if n:out.add('n:'+n[:3]);out.add('s:'+n.split()[-1][:3])
    for p in re.findall(r'\b\d{4,5}\b',x):out.add('p:'+p)
    return out
def candidate_pairs(rows):
    bins={}; pairs=set()
    for i,r in enumerate(rows):
        for k in keys(r):bins.setdefault(k,[]).append(i)
    for members in bins.values():pairs.update(combinations(members,2))
    return sorted(pairs)
def main():
    path=ROOT/'ml/febrl1.csv'
    if not path.exists():urllib.request.urlretrieve('https://raw.githubusercontent.com/J535D165/recordlinkage/master/recordlinkage/datasets/febrl/dataset1.csv',path)
    with path.open() as f:source=list(csv.DictReader(f,skipinitialspace=True))
    rows=[{'entity':re.search(r'rec-(\d+)',r['rec_id']).group(1),'name':' '.join(filter(None,[r['given_name'],r['surname']])),'address':' '.join(filter(None,[r['street_number'],r['address_1'],r['address_2'],r['suburb'],r['postcode']]))} for r in source]
    entities=sorted({r['entity'] for r in rows},key=int);random.Random(42).shuffle(entities);train_ids=set(entities[:400])
    train=[r for r in rows if r['entity'] in train_ids];test=[r for r in rows if r['entity'] not in train_ids]
    tp=candidate_pairs(train);vp=candidate_pairs(test)
    x=[features(train[a],train[b]) for a,b in tp];y=[int(train[a]['entity']==train[b]['entity']) for a,b in tp]
    vx=[features(test[a],test[b]) for a,b in vp];vy=[int(test[a]['entity']==test[b]['entity']) for a,b in vp]
    model=LogisticRegression(C=1,max_iter=2000,random_state=42).fit(x,y)
    pred=(model.predict_proba(vx)[:,1]>=.8).astype(int)
    report=classification_report(vy,pred,output_dict=True,zero_division=0)
    candidate_positives=sum(vy);total_positives=sum(1 for a,b in combinations(range(len(test)),2) if test[a]['entity']==test[b]['entity'])
    meta={'name':'Régression logistique','version':'1.0.0','corpus':'FEBRL 1 — contacts synthétiques','source':'https://recordlinkage.readthedocs.io/en/stable/ref-datasets.html','trainEntities':400,'testEntities':100,'trainRows':len(train),'testRows':len(test),'trainPairs':len(tp),'testPairs':len(vp),'candidateRecall':candidate_positives/total_positives,'pipelineRecall':sum(int(p==1 and y==1) for p,y in zip(pred,vy))/total_positives,'threshold':.8,'report':report,'confusionMatrix':confusion_matrix(vy,pred).tolist(),'features':['Similarité nom','Similarité adresse','Nom identique','Adresse identique','Nom manquant','Adresse manquante'],'limitations':'Benchmark synthétique australien, pas de validation sur vos contacts. Split par entité (graine 42). Le filtrage de candidats peut manquer des doublons. Emails absents du corpus : égalité email signalée comme règle séparée, pas comme résultat ML. Scores non calibrés. Licence du corpus à confirmer avant exploitation commerciale.'}
    artifact={'weights':model.coef_[0].tolist(),'intercept':float(model.intercept_[0]),'meta':meta}
    (ROOT/'packages/web/src/api/models/contacts.json').write_text(json.dumps(artifact))
    fixtures=[{'a':test[a],'b':test[b],'features':features(test[a],test[b]),'score':float(model.predict_proba([features(test[a],test[b])])[0,1])} for a,b in vp[:20]]
    (ROOT/'ml/contacts-parity.json').write_text(json.dumps(fixtures))
    (ROOT/'ml/contacts-evaluation.json').write_text(json.dumps(meta,indent=2))
    print(json.dumps(meta,indent=2))
if __name__=='__main__':main()