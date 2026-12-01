import { GmailPicker } from "../components/gmail-picker";
import { useState } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  ShieldCheck,
  Mail,
  Layers3,
  Fingerprint,
  ScanLine,
  Upload,
  Download,
  AlertTriangle,
  X,
  ChevronRight,
  Activity,
} from "lucide-react";
import { useAnalyze, useBatch, useModelInfo } from "../queries/spam";
import { parseCSV, download } from "../lib/csv";
const examples = [
  {
    name: "Email professionnel",
    subject: "Project meeting tomorrow",
    body: "Hi team, please review the attached project notes before our meeting tomorrow. We will discuss the schedule and next steps. Thanks for your help.",
  },
  {
    name: "Offre suspecte",
    subject: "Congratulations! Claim your cash prize now",
    body: "You have won a free cash prize! Click now to claim your money. Limited time offer, act immediately. Buy now and get free money guaranteed. Credit card required.",
  },
];
export default function Mailguard() {
  const [tab, setTab] = useState("analyse"),
    [subject, setSubject] = useState(""),
    [body, setBody] = useState(""),
    [csvError, setCsvError] = useState(""),
    [filename, setFilename] = useState(""),
    [feedback, setFeedback] = useState("");
  const analysis = useAnalyze(),
    batch = useBatch(),
    info = useModelInfo();
  const [gmailResult, setGmailResult] = useState<typeof analysis.data>();
  const r = gmailResult ?? analysis.data;
  function reset() {
    setGmailResult(undefined);
    setSubject("");
    setBody("");
    setFeedback("");
    analysis.reset();
  }
  return (
    <div className="site" id="top">
      <header>
        <a className="brand" href="#top">
          <ShieldCheck size={25} />
          <span>
            mailguard<span className="brand-dot">.</span>
          </span>
        </a>
        <nav>
          <a href="#atelier">Analyser un email</a>
          <button
            onClick={() => {
              setTab("modele");
              document.getElementById("atelier")?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            Le modèle
          </button>
        </nav>
        <a className="nav-cta" href="#atelier">
          Ouvrir l’atelier <ArrowUpRight size={15} />
        </a>
      </header>
      <main>
        <section className="hero atelier-intro">
          <div className="atelier-heading"><p className="cl-kicker">01 / COURRIER</p><h1>MailGuard</h1><p>Vérifiez si un e-mail en anglais ressemble à du spam. Le résultat indique quels mots ont influencé le score.</p></div>
          <img src="/images/claritylab/mailguard.webp" width="112" height="112" alt="" />
        </section>
        <section className="workspace" id="atelier">
          <div className="section-heading">
            <div>
              <div className="eyebrow">VOTRE ATELIER D’ANALYSE</div>
              <h2>Analyser un e-mail</h2>
            </div>
            <span className="version">
              <span className="live-dot" /> Modèle v1.0 · Anglais
            </span>
          </div>
          {tab === "analyse" && <GmailPicker onClear={reset} onAnalyzed={({ subject: selectedSubject, result }) => { reset(); setSubject(selectedSubject); setGmailResult(result); }} />}
          <div className="panel">
            <div className="tabs">
              {[
                ["analyse", "Email unique", Mail],
                ["lot", "Analyse par lot", Layers3],
                ["modele", "Le modèle", Activity],
              ].map(([key, label, Icon]: any) => (
                <button
                  key={key}
                  className={tab === key ? "active" : ""}
                  onClick={() => setTab(key)}
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
              <span className="private">
                <Fingerprint size={14} /> Privé par défaut
              </span>
            </div>
            {tab === "analyse" && (
              <div className="analyzer">
                <div className="editor">
                  <div className="editor-heading">
                    <h3>Le message à examiner</h3>
                    <button className="quiet" onClick={reset}>
                      <X size={14} /> Effacer
                    </button>
                  </div>
                  <label htmlFor="subject">
                    Objet de l’email <span>facultatif</span>
                  </label>
                  <input
                    id="subject"
                      aria-label="Objet de l’email"
                    value={subject}
                    maxLength={500}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      setGmailResult(undefined);
                      analysis.reset();
                    }}
                    placeholder="Ex. Your account needs attention"
                  />
                  <label htmlFor="body">Contenu du message</label>
                  <textarea
                    id="body"
                      aria-label="Contenu du message"
                    value={body}
                    maxLength={20000}
                    onChange={(e) => {
                      setBody(e.target.value);
                      setGmailResult(undefined);
                      analysis.reset();
                      setFeedback("");
                    }}
                    placeholder={
                      "Collez ici le texte de votre email en anglais…\n\nLes pièces jointes et les liens ne seront pas ouverts."
                    }
                  />
                  <div className="text-meta">
                    <span>Texte uniquement · 10 caractères minimum</span>
                    <span>{body.length.toLocaleString("fr")} / 20 000</span>
                  </div>
                  <div className="examples">
                    <span>Pas d’email sous la main ?</span>
                    {examples.map((e) => (
                      <button
                        key={e.name}
                        onClick={() => {
                          setSubject(e.subject);
                          setBody(e.body);
                          setGmailResult(undefined);
                      analysis.reset();
                          setFeedback("");
                        }}
                      >
                        {e.name}
                        <ArrowUpRight size={12} />
                      </button>
                    ))}
                  </div>
                  <button
                    className="primary analyze-button"
                    disabled={body.trim().length < 10 || analysis.isPending}
                    onClick={() => {
                      setFeedback("");
                      setGmailResult(undefined);
                      analysis.mutate({ subject, body });
                    }}
                  >
                    <ScanLine size={17} />
                    {analysis.isPending ? "Analyse en cours…" : "Analyser cet email"}
                    <ArrowRight size={16} />
                  </button>
                  {analysis.isError && (
                    <p role="alert" className="error">
                      Analyse indisponible : {analysis.error.message}
                    </p>
                  )}
                  <p className="small-note">
                    <ShieldCheck size={13} /> Traité en mémoire. Aucun stockage côté serveur.
                  </p>
                </div>
                <div className="result" aria-live="polite">
                  {!r ? (
                    <div className="empty-result">
                      <div className="scan-symbol">
                        <ScanLine size={36} />
                      </div>
                      <span className="eyebrow">CHAQUE SIGNAL COMPTE</span>
                      <h3>
                        {analysis.isPending
                          ? "Nous examinons le texte…"
                          : "Votre analyse commence ici."}
                      </h3>
                      <p>
                        Ajoutez un message pour découvrir sa classification et les mots qui
                        influencent le modèle.
                      </p>
                      <div className="ghost-lines">
                        <span />
                        <span />
                        <span />
                      </div>
                      <div className="result-hint">
                        <span className="live-dot" /> Prédiction réelle, pas de règles simulées
                      </div>
                    </div>
                  ) : (
                    <div className="result-content">
                      <div className={"verdict " + r.label}>
                        {r.label === "legitime" ? (
                          <ShieldCheck size={24} />
                        ) : (
                          <AlertTriangle size={24} />
                        )}
                        <div>
                          <span>CLASSIFICATION DU MODÈLE</span>
                          <h3>
                            {r.label === "spam"
                              ? "Spam probable"
                              : r.label === "legitime"
                                ? "Message probablement légitime"
                                : "À vérifier manuellement"}
                          </h3>
                        </div>
                      </div>
                      <div className="score">
                        <strong>
                          {(r.score * 100).toFixed(1)}
                          <small>%</small>
                        </strong>
                        <span>
                          Score spam
                          <br />
                          <small>Non calibré · pas une certitude</small>
                        </span>
                      </div>
                      <div className="score-bar">
                        <span style={{ width: `${r.score * 100}%` }} />
                      </div>
                      <h4>Les indices du texte</h4>
                      <div className="terms">
                        {r.terms.map((t) => (
                          <span
                            title={"Contribution log-score : " + t.contribution.toFixed(2)}
                            key={t.word}
                            className={t.contribution > 0 ? "spam-term" : "ham-term"}
                          >
                            {t.word}
                            <small>{t.contribution > 0 ? "+" : "−"}</small>
                          </span>
                        ))}
                      </div>
                      <p className="small-note">
                        Violet : vers spam · Vert : vers légitime. Contributions au modèle, pas
                        preuves de danger.
                      </p>
                      <div className="coverage">
                        <span>Vocabulaire reconnu</span>
                        <strong>{Math.round(r.coverage * 100)}%</strong>
                      </div>
                      <div className="feedback">
                        <p>Le résultat vous semble incorrect ?</p>
                        <button
                          onClick={() =>
                            setFeedback(
                              "Retour noté pour cette session uniquement. Aucun message transmis ni conservé.",
                            )
                          }
                        >
                          Signaler une erreur <ArrowUpRight size={13} />
                        </button>
                        {feedback && <p className="small-note">{feedback}</p>}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
            {tab === "lot" && (
              <div className="batch-view">
                <Upload size={33} />
                <h3>Une seule analyse, plusieurs messages.</h3>
                <p>
                  CSV UTF-8 avec les colonnes <code>subject</code> et <code>body</code>.<br />
                  100 emails maximum · 1 Mo maximum · aucun stockage.
                </p>
                <label className="primary file-button">
                  {batch.isPending ? "Analyse en cours…" : "Choisir un fichier CSV"}
                  <input
                    type="file"
                      aria-label="Choisir un fichier CSV"
                    accept=".csv,text/csv"
                    disabled={batch.isPending}
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      setCsvError("");
                      batch.reset();
                      try {
                        if (f.size > 1000000)
                          throw new Error("Fichier trop volumineux (1 Mo maximum).");
                        const messages = parseCSV(await f.text());
                        setFilename(f.name);
                        batch.mutate({ messages });
                      } catch (err) {
                        setCsvError((err as Error).message);
                      }
                      e.target.value = "";
                    }}
                  />
                </label>
                <button
                  className="quiet"
                  onClick={() =>
                    download(
                      "exemple-mailguard.csv",
                      "subject,body\nProject meeting,Hi team please review the project notes before our meeting tomorrow.\nCash prize,You have won free money claim your cash prize now limited time offer.\n",
                    )
                  }
                >
                  Télécharger un exemple <Download size={14} />
                </button>
                {(csvError || batch.isError) && (
                  <p className="error">{csvError || batch.error?.message}</p>
                )}
                {batch.data && (
                  <div className="batch-results">
                    <div className="editor-heading">
                      <h4>
                        {filename} · {batch.data.length} résultats
                      </h4>
                      <button
                        className="quiet"
                        onClick={() =>
                          download(
                            "resultats-mailguard.csv",
                            "ligne,classification,score_spam\n" +
                              batch.data
                                .map((x) => `${x.index + 2},${x.label},${x.score}`)
                                .join("\n"),
                          )
                        }
                      >
                        Exporter <Download size={14} />
                      </button>
                    </div>
                    <table>
                      <thead>
                        <tr>
                          <th>Ligne CSV</th>
                          <th>Classification</th>
                          <th>Score spam</th>
                        </tr>
                      </thead>
                      <tbody>
                        {batch.data.map((x) => (
                          <tr key={x.index}>
                            <td>{x.index + 2}</td>
                            <td>
                              {x.label === "legitime"
                                ? "Légitime probable"
                                : x.label === "spam"
                                  ? "Spam probable"
                                  : "Incertain"}
                            </td>
                            <td>{(x.score * 100).toFixed(1)}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
            {tab === "modele" && (
              <div className="model-view">
                <div className="eyebrow">TRANSPARENCE AVANT TOUT</div>
                <h3>Un modèle mesuré. Des limites visibles.</h3>
                {info.isLoading ? (
                  <p>Chargement de la fiche…</p>
                ) : info.isError ? (
                  <p className="error">Fiche indisponible : {info.error.message}</p>
                ) : (
                  info.data && (
                    <>
                      <p>
                        {info.data.name} · Comptage de mots ·{" "}
                        {info.data.vocabularySize.toLocaleString("fr")} termes
                      </p>
                      <div className="metrics">
                        {[
                          ["Précision spam", info.data.report["1"].precision],
                          ["Rappel spam", info.data.report["1"].recall],
                          ["F1 spam", info.data.report["1"]["f1-score"]],
                        ].map(([label, value]) => (
                          <div key={String(label)}>
                            <strong>{(Number(value) * 100).toFixed(1)}%</strong>
                            <span>{label}</span>
                          </div>
                        ))}
                      </div>
                      <p>
                        {info.data.trainCount} emails d’entraînement · {info.data.testCount} emails
                        de test · graine 42.
                        <br />
                        Matrice : 541 légitimes corrects, 3 faux positifs, 30 spams manqués, 66
                        spams détectés.
                      </p>
                      <div className="warning">
                        <AlertTriangle size={20} />
                        <p>
                          {info.data.limitations} Validation sur emails récents et revue de licence
                          requises avant usage en production.
                        </p>
                      </div>
                      <a className="quiet" href={info.data.source} target="_blank" rel="noreferrer">
                        Consulter la source du corpus <ArrowUpRight size={14} />
                      </a>
                    </>
                  )
                )}
              </div>
            )}
          </div>
          <p className="under-panel">
            <AlertTriangle size={13} /> Un assistant de tri, pas un antivirus. Ne supprimez jamais
            un email sur cette seule prédiction.
          </p>
        </section>
        <section className="benefits">
          <div className="section-title">
            <div className="eyebrow">COMPRENDRE, PAS SEULEMENT CLASSER</div>
            <h2>
              La sécurité commence
              <br />
              par la transparence.
            </h2>
          </div>
          <div className="benefit-grid">
            {[
              [
                ScanLine,
                "Un vrai modèle entraîné",
                "Un classifieur statistique construit sur des emails annotés, avec une évaluation consultable.",
              ],
              [
                Fingerprint,
                "Vos messages restent les vôtres",
                "Ni connexion à votre messagerie, ni conservation du contenu sur le serveur.",
              ],
              [
                ShieldCheck,
                "La décision vous appartient",
                "Des indices lisibles et une zone d’incertitude. Vous gardez toujours le dernier mot.",
              ],
            ].map(([Icon, title, text]: any) => (
              <article key={title}>
                <div className="benefit-icon">
                  <Icon size={24} />
                </div>
                <h3>{title}</h3>
                <p>{text}</p>
                <span className="detail-line" />
              </article>
            ))}
          </div>
        </section>
        <section className="closing">
          <ShieldCheck size={36} />
          <h2>
            Un peu moins de bruit.
            <br />
            Un peu plus de contrôle.
          </h2>
          <a className="primary" href="#atelier">
            Retour à l’atelier <ChevronRight size={16} />
          </a>
          <p>Version pilote · Validation terrain nécessaire avant production</p>
        </section>
      </main>
      <footer>
        <a className="brand" href="#top">
          <ShieldCheck size={20} />
          mailguard.
        </a>
        <span>Email Spam Detection · Projet 01 / 03</span>
        <span>Conçu pour comprendre.</span>
      </footer>
    </div>
  );
}
