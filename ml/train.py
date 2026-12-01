"""Train body-only multinomial NB; export safe JSON for TypeScript inference."""
import email, email.policy, hashlib, json, re, tarfile, urllib.request
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import CountVectorizer
from sklearn.naive_bayes import MultinomialNB
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report, confusion_matrix

ROOT = Path(__file__).resolve().parents[1]
def text_of(raw):
    msg = email.message_from_bytes(raw, policy=email.policy.default)
    parts = []
    for p in msg.walk():
        if p.get_content_type() == 'text/plain' and p.get_content_disposition() != 'attachment':
            try: parts.append(p.get_content())
            except Exception: pass
    return re.sub(r'<[^>]*>', ' ', str(msg.get('subject', ''))+'\n'+'\n'.join(parts)).lower()

def main():
    rows, labels, seen = [], [], set()
    for name, label in [('20030228_easy_ham',0),('20030228_hard_ham',0),('20030228_spam',1)]:
        path = ROOT / 'ml' / (name+'.tar.bz2')
        if not path.exists(): urllib.request.urlretrieve('https://spamassassin.apache.org/old/publiccorpus/'+path.name,path)
        with tarfile.open(path) as tar:
            for member in tar.getmembers():
                if not member.isfile() or member.name.endswith('cmds'): continue
                text = text_of(tar.extractfile(member).read())
                key = hashlib.sha256(re.sub(r'\s+',' ',text).encode()).hexdigest()
                if key in seen or not text.strip(): continue
                seen.add(key); rows.append(text); labels.append(label)
    xtrain, xtest, ytrain, ytest = train_test_split(rows,labels,test_size=.2,random_state=42,stratify=labels)
    vectorizer = CountVectorizer(token_pattern=r'\b[a-z0-9]{2,}\b',max_features=18000)
    train = vectorizer.fit_transform(xtrain)
    model = MultinomialNB(alpha=1).fit(train,ytrain)
    scores = model.predict_proba(vectorizer.transform(xtest))[:,1]
    pred = (scores >= .95).astype(int)
    report = classification_report(ytest,pred,output_dict=True,zero_division=0)
    meta = {'name':'Multinomial Naive Bayes','version':'1.0.0','corpus':'SpamAssassin public corpus (2002–2003)','source':'https://spamassassin.apache.org/old/publiccorpus/readme.html','trainCount':len(ytrain),'testCount':len(ytest),'totalCount':len(rows),'vocabularySize':len(vectorizer.vocabulary_),'threshold':.95,'report':report,'confusionMatrix':confusion_matrix(ytest,pred).tolist(),'limitations':'Corpus ancien, anglais, séparation aléatoire après déduplication exacte. Pas de validation prospective ni par source. Scores non calibrés. Ne détecte pas toutes les menaces ni le phishing.'}
    artifact = {'vocabulary':{k:int(v) for k,v in vectorizer.vocabulary_.items()},'logProb':model.feature_log_prob_.tolist(),'logPrior':model.class_log_prior_.tolist(),'meta':meta}
    dest = ROOT/'packages/web/src/api/models'; dest.mkdir(parents=True,exist_ok=True)
    (dest/'spam.json').write_text(json.dumps(artifact))
    (ROOT/'ml/evaluation.json').write_text(json.dumps(meta,indent=2))
    print(json.dumps(meta,indent=2))
if __name__ == '__main__': main()