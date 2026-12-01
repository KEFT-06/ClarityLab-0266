"""FEVER text-only baseline; no evidence retrieval or factual verification."""
import json,re
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score,classification_report,confusion_matrix
ROOT=Path(__file__).resolve().parents[1]
seen=set();counts={}
def load(split):
 rows=[];excluded=duplicates=0
 for line in open(ROOT/'ml'/f'fever-{split}.jsonl'):
  r=json.loads(line)
  if r['label']=='NOT ENOUGH INFO':excluded+=1;continue
  key=' '.join(re.findall(r'[a-z0-9]{2,}',r['claim'].lower()))
  if key in seen:duplicates+=1;continue
  seen.add(key);rows.append((r['claim'],int(r['label']=='REFUTES')))
 counts[split]={'excluded':excluded,'duplicates':duplicates}
 return rows
train=load('train');valid=load('valid');test=load('test')
vec=TfidfVectorizer(max_features=18000,token_pattern=r'\b[a-z0-9]{2,}\b',sublinear_tf=True)
x=vec.fit_transform([r[0] for r in train]);clf=LogisticRegression(C=1,max_iter=500,random_state=42,class_weight='balanced').fit(x,[r[1] for r in train])
def evaluate(rows):
 texts=[r[0] for r in rows];y=np.array([r[1] for r in rows]);scores=clf.predict_proba(vec.transform(texts))[:,1];pred=(scores>=.5).astype(int)
 accepted=[]
 for text,score in zip(texts,scores):
  tokens=re.findall(r'[a-z0-9]{2,}',text.lower());known=sum(t in vec.vocabulary_ for t in tokens)
  accepted.append(known>=5 and known/max(len(tokens),1)>=.35 and len(tokens)<=120 and (score<=.35 or score>=.65))
 accepted=np.array(accepted)
 return {'count':len(rows),'accuracy':float(accuracy_score(y,pred)),'report':classification_report(y,pred,output_dict=True,zero_division=0),'confusion':confusion_matrix(y,pred).tolist(),'selectiveCount':int(accepted.sum()),'selectiveCoverage':float(accepted.mean()),'selectiveAccuracy':float(accuracy_score(y[accepted],pred[accepted])) if accepted.any() else None}
meta={'version':'fever-text-lr-1.0','name':'TF-IDF + régression logistique','corpus':'FEVER · affirmations dérivées de Wikipedia · 2018','source':'https://aclanthology.org/N18-1074/','datasetSource':'https://fever.ai/dataset/fever.html','license':'Annotations sous les conditions Wikipedia applicables ; CC BY-SA 3.0 lorsque ces conditions sont indisponibles. Attribution et partage à l’identique requis. Artefact dérivé distribué sous CC BY-SA 3.0, sans supprimer les droits applicables aux sources. Revue juridique préalable à toute exploitation.','authors':'James Thorne, Andreas Vlachos, Christos Christodoulopoulos, Arpit Mittal (2018)','trainCount':len(train),'validation':evaluate(valid),'test':evaluate(test),'excludedLabels':['NOT ENOUGH INFO'],'excludedCounts':counts,'duplicatesRemoved':sum(c['duplicates'] for c in counts.values()),'vocabularySize':len(vec.vocabulary_),'majorityTestAccuracy':float(max(np.mean([r[1] for r in test]),1-np.mean([r[1] for r in test]))),'sharedTestSpeakers':0,'thresholds':[.35,.65],'limitations':'Texte seul : aucune preuve Wikipedia consultée. Le score reflète des signaux lexicaux des annotations SUPPORTS/REFUTES, pas la vérité. NOT ENOUGH INFO exclu. Splits officiels dédupliqués, mais des entités et gabarits peuvent rester communs. Corpus ancien synthétique non représentatif des actualités. Scores non calibrés. Statistiques sélectives incluent les garde-fous de couverture, longueur et score.'}
artifact={'vocabulary':{k:int(v) for k,v in vec.vocabulary_.items()},'idf':vec.idf_.tolist(),'weights':clf.coef_[0].tolist(),'intercept':float(clf.intercept_[0]),'meta':meta}
(ROOT/'packages/web/src/api/models/news.json').write_text(json.dumps(artifact))
(ROOT/'ml/news-evaluation.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False))
(ROOT/'ml/news-parity.json').write_text(json.dumps([{'text':r[0],'score':float(clf.predict_proba(vec.transform([r[0]]))[0,1])} for r in test[:20]]))
print(json.dumps(meta,indent=2,ensure_ascii=False))
