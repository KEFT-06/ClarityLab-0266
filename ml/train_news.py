import csv,json,re
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import classification_report,confusion_matrix,accuracy_score
ROOT=Path(__file__).resolve().parents[1]
LABELS={'false':1,'pants-fire':1,'true':0,'mostly-true':0}
seen=set()
def load(split):
    result=[];excluded=0;duplicates=0
    with open(ROOT/'ml/liar'/f'{split}.tsv') as f:
        for row in csv.reader(f,delimiter='\t',quoting=csv.QUOTE_NONE):
            if row[1] not in LABELS: excluded+=1;continue
            text=row[2];key=' '.join(re.findall(r'[a-z0-9]{2,}',text.lower()))
            if key in seen:duplicates+=1;continue
            seen.add(key);result.append((text,LABELS[row[1]],row[4]))
    return result,excluded,duplicates
train,extrain,dtrain=load('train');valid,exvalid,dvalid=load('valid');test,extest,dtest=load('test')
vec=TfidfVectorizer(max_features=10000,ngram_range=(1,1),token_pattern=r'\b[a-z0-9]{2,}\b',sublinear_tf=True)
X=vec.fit_transform([r[0] for r in train]);y=np.array([r[1] for r in train]);clf=LogisticRegression(C=1,max_iter=1000,random_state=42).fit(X,y)
def evaluate(rows):
    xx=vec.transform([r[0] for r in rows]);yy=np.array([r[1] for r in rows]);scores=clf.predict_proba(xx)[:,1];pred=(scores>=.5).astype(int)
    accepted=(scores<=.35)|(scores>=.65)
    return {'count':len(rows),'accuracy':accuracy_score(yy,pred),'report':classification_report(yy,pred,output_dict=True,zero_division=0),'confusion':confusion_matrix(yy,pred).tolist(),'selectiveCount':int(accepted.sum()),'selectiveCoverage':float(accepted.mean()),'selectiveAccuracy':float(accuracy_score(yy[accepted],pred[accepted])) if accepted.any() else None}
meta={'version':'liar-text-lr-1.0','name':'TF-IDF + régression logistique','corpus':'LIAR · affirmations politiques américaines · 2017','source':'https://aclanthology.org/P17-2067/','datasetSource':'https://www.cs.ucsb.edu/~william/data/liar_dataset.zip','license':'Recherche uniquement ; copyright conservé par les sources originales. Pas d’utilisation commerciale autorisée par ce corpus.','trainCount':len(train),'validation':evaluate(valid),'test':evaluate(test),'excludedLabels':['half-true','barely-true'],'excludedCounts':{'train':extrain,'valid':exvalid,'test':extest},'duplicatesRemoved':dtrain+dvalid+dtest,'vocabularySize':len(vec.vocabulary_),'majorityTestAccuracy':max(np.mean([r[1] for r in test]),1-np.mean([r[1] for r in test])),'sharedTestSpeakers':len(set(r[2] for r in train)&set(r[2] for r in test)),'thresholds':[.35,.65],'limitations':'Texte seul, sans recherche de sources ni vérification des faits. Labels intermédiaires exclus. Splits officiels après déduplication textuelle ; des locuteurs restent communs entre train et test. Corpus ancien et politique américain, non représentatif des articles actuels. Scores non calibrés. Les seuils 35/65 sont des choix de pilote, pas une garantie de fiabilité.'}
artifact={'vocabulary':{k:int(v) for k,v in vec.vocabulary_.items()},'idf':vec.idf_.tolist(),'weights':clf.coef_[0].tolist(),'intercept':float(clf.intercept_[0]),'meta':meta}
(ROOT/'packages/web/src/api/models/news.json').write_text(json.dumps(artifact))
(ROOT/'ml/news-evaluation.json').write_text(json.dumps(meta,indent=2,ensure_ascii=False))
fixtures=[{'text':r[0],'score':float(clf.predict_proba(vec.transform([r[0]]))[0,1])} for r in test[:20]]
(ROOT/'ml/news-parity.json').write_text(json.dumps(fixtures))
print(json.dumps(meta,indent=2,ensure_ascii=False))