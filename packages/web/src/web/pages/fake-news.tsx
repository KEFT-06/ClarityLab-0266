import { useState } from "react";
import {
  Newspaper,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
  Download,
  Search,
  FileText,
  SlidersHorizontal,
  Check,
} from "lucide-react";
import { useNewsAnalyze, useNewsBatch, useNewsInfo } from "../queries/news";
import { readContactsCSV, encodeCSV } from "../lib/contacts-csv";
import { download } from "../lib/csv";
const names: Record<string, string> = {
  incertain: "Signal insuffisant · abstention",
  false_like: "Ressemblance aux affirmations annotées fausses",
  true_like: "Ressemblance aux affirmations annotées plutôt vraies",
};
const reasons: Record<string, string> = {
  too_short: "Trop peu de mots reconnus.",
  low_coverage: "Vocabulaire éloigné du corpus.",
  long_text: "Texte trop long : le modèle est entraîné sur des affirmations courtes.",
  ambiguous: "Score dans la zone d’incertitude 35–65 %.",
};
const sample = "The government has spent more money on education than ever before.";
const demo =
  'text\n"The government has spent more money on education than ever before."\n"The unemployment rate has doubled in the last four years."\n';
export default function FakeNews() {
  const [tab, setTab] = useState("single"),
    [text, setText] = useState(""),
    [error, setError] = useState(""),
    [batchText, setBatchText] = useState<string[]>([]),
    [filename, setFilename] = useState(""),
    [reading, setReading] = useState(false);
  const single = useNewsAnalyze(),
    batch = useNewsBatch(),
    info = useNewsInfo();
  const busy = single.isPending || batch.isPending || reading;
  async function analyze() {
    setError("");
    single.reset();
    try {
      if (text.trim().length < 10) throw new Error("Saisissez au moins 10 caractères en anglais.");
      await single.mutateAsync({ text: text.trim() });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function loadCSV(source: string, name: string) {
    const f = readContactsCSV(source);
    const col = f.headers.findIndex((h) => h.trim().toLowerCase() === "text");
    if (col < 0) throw new Error("Colonne text requise.");
    const rows = f.rows.map((r) => r[col]);
    if (rows.length > 50 || rows.some((t) => t.trim().length < 10 || t.length > 2000))
      throw new Error("2–50 affirmations ; 10–2 000 caractères par texte CSV.");
    setBatchText(rows);
    setFilename(name);
    batch.reset();
    setError("");
  }
  async function runBatch() {
    batch.reset();
    setError("");
    try {
      await batch.mutateAsync({ statements: batchText.map((text) => ({ text })) });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function clear() {
    setText("");
    setBatchText([]);
    setFilename("");
    single.reset();
    batch.reset();
    setError("");
  }
  const result = single.data;
  return (
    <div className="cm verity">
      <header>
        <a className="brand" href="/fake-news">
          <Newspaper size={25} />
          verity<span className="brand-dot">.</span>
        </a>
        <span className="cm-header-note">FAKE NEWS DETECTION · RESEARCH</span>
        <span className="version">
          <span className="live-dot" /> Pilote · v1.0
        </span>
      </header>
      <main>
        <section className="cm-hero verity-hero">
          <div className="eyebrow">PROJET 03 · INFORMATION INTELLIGENCE</div>
          <h1>
            Un signal n’est pas
            <br />
            <span>une preuve.</span>
          </h1>
          <p>
            Explorez les signaux d’une affirmation en anglais.
            <br />
            Puis vérifiez les faits, les sources et le contexte.
          </p>
          <div className="verity-chain">
            <span>
              <FileText size={20} />
              Affirmation
            </span>
            <ArrowRight size={16} />
            <span>
              <SlidersHorizontal size={20} />
              Modèle lexical
            </span>
            <ArrowRight size={16} />
            <span>
              <Search size={20} />
              Vérification humaine
            </span>
          </div>
          <div className="cm-assurance">
            <ShieldCheck size={14} /> Texte non stocké par ce module <span>·</span> Scores non
            calibrés <span>·</span> Recherche uniquement
          </div>
        </section>
        <section className="workspace cm-workspace">
          <div className="section-heading">
            <div>
              <div className="eyebrow">L’ATELIER VERITY</div>
              <h2>Analyser sans conclure trop vite.</h2>
            </div>
            <button className="quiet" disabled={busy} onClick={clear}>
              Effacer la session
            </button>
          </div>
          <div className="panel">
            <div className="tabs cm-tabs">
              {[
                { id: "single", label: "Une affirmation", Icon: Search },
                { id: "batch", label: "Lot CSV", Icon: FileText },
                { id: "model", label: "Le modèle", Icon: SlidersHorizontal },
              ].map(({ id, label, Icon }) => (
                <button className={tab === id ? "active" : ""} key={id} onClick={() => setTab(id)}>
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>
            <div className="verity-disclaimer">
              <AlertTriangle size={16} />
              <span>
                Ce modèle ne consulte aucune source et ne vérifie aucun fait. Il ne peut pas établir
                qu’une information est vraie ou fausse. Ne l’utilisez pas pour une décision
                éditoriale automatique.
              </span>
            </div>
            {error && (
              <div className="cm-alert" role="alert">
                {error}
              </div>
            )}
            {tab === "single" && (
              <div className="verity-analysis">
                <div className="verity-input">
                  <div className="eyebrow">TEXTE ANGLAIS · AFFIRMATION COURTE</div>
                  <h3>Que souhaitez-vous examiner ?</h3>
                  <p>
                    Une affirmation factuelle à la fois. Pour un article, isolez une affirmation :
                    au-delà de 120 mots reconnus ou non, le modèle s’abstient.
                  </p>
                  <label htmlFor="statement">Affirmation</label>
                  <textarea
                    id="statement"
                    aria-label="Affirmation en anglais"
                    placeholder="Paste a short English factual claim here…"
                    value={text}
                    maxLength={5000}
                    disabled={busy}
                    onChange={(e) => {
                      setText(e.target.value);
                      single.reset();
                      setError("");
                    }}
                  />
                  <div className="verity-input-meta">
                    <button
                      className="quiet"
                      disabled={busy}
                      onClick={() => {
                        setText(sample);
                        single.reset();
                      }}
                    >
                      Utiliser un exemple fictif
                    </button>
                    <span>{text.length} / 5 000</span>
                  </div>
                  <button
                    className="primary"
                    disabled={busy || text.trim().length < 10}
                    onClick={analyze}
                  >
                    <Search size={16} />
                    {single.isPending ? "Analyse en cours…" : "Analyser les signaux"}
                    <ArrowRight size={16} />
                  </button>
                </div>
                <div className="verity-result" aria-live="polite">
                  {result ? (
                    <>
                      <div className="eyebrow">RÉSULTAT EXPÉRIMENTAL</div>
                      <h3
                        className={
                          result.label === "incertain" ? "neutral-signal" : "lexical-signal"
                        }
                      >
                        {names[result.label]}
                      </h3>
                      {result.reason && <p>{reasons[result.reason]}</p>}
                      <div className="verity-score">
                        <strong>
                          {(result.score * 100).toFixed(1)}
                          <small>%</small>
                        </strong>
                        <span>
                          Score de classe « false / pants-fire »<br />
                          Ce n’est pas une probabilité de mensonge.
                        </span>
                      </div>
                      <div className="verity-score-bar">
                        <span style={{ width: result.score * 100 + "%" }} />
                      </div>
                      <p>
                        {result.known} mots reconnus sur {result.tokens} · couverture lexicale{" "}
                        {(result.coverage * 100).toFixed(0)} %. Le score reste affiché même en cas
                        d’abstention ; il n’est alors pas interprétable comme une suggestion.
                      </p>
                      <h4>Ce qui a influencé le score</h4>
                      <div className="verity-terms">
                        {result.terms.map((t) => (
                          <span
                            key={t.word}
                            className={t.contribution > 0 ? "toward-false" : "toward-true"}
                          >
                            {t.word}
                            <small>
                              {t.contribution >= 0 ? "+" : ""}
                              {t.contribution.toFixed(3)}
                            </small>
                          </span>
                        ))}
                      </div>
                      <p className="small-note">
                        + rapproche la classe fausse ; − rapproche la classe plutôt vraie.
                        Contributions lexicales au log-score, pas preuves factuelles.
                      </p>
                      <button
                        className="quiet"
                        onClick={() =>
                          download(
                            "verity-analyse.json",
                            JSON.stringify(
                              {
                                text,
                                ...result,
                                warning:
                                  "Analyse lexicale expérimentale, aucune vérification des faits.",
                                createdAt: new Date().toISOString(),
                              },
                              null,
                              2,
                            ),
                            "application/json",
                          )
                        }
                      >
                        <Download size={14} /> Exporter l’analyse JSON
                      </button>
                    </>
                  ) : (
                    <div className="verity-empty">
                      <Search size={36} />
                      <h3>La nuance avant le verdict.</h3>
                      <p>
                        L’analyse apparaîtra ici avec son incertitude et ses contributions
                        lexicales. Aucun résultat n’est généré avant votre demande.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
            {tab === "batch" && (
              <div className="verity-batch">
                <h3>Comparer plusieurs affirmations.</h3>
                <p>
                  CSV UTF-8, séparateur virgule, colonne <code>text</code>. 2 à 50 affirmations · 1
                  Mo maximum · 2 000 caractères par cellule. Aucun fichier n’est conservé sur le
                  serveur.
                </p>
                <div className="verity-batch-controls">
                  <label className="secondary">
                    Choisir un CSV
                    <input
                      aria-label="Importer les affirmations CSV"
                      type="file"
                      accept=".csv,text/csv"
                      disabled={busy}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        setReading(true);
                        try {
                          if (f.size > 1000000) throw new Error("1 Mo maximum.");
                          loadCSV(await f.text(), f.name);
                        } catch (err) {
                          setError((err as Error).message);
                        } finally {
                          setReading(false);
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>
                  <button
                    className="quiet"
                    disabled={busy}
                    onClick={() => loadCSV(demo, "verity-demo.csv")}
                  >
                    Essayer la démonstration
                  </button>
                  <button className="quiet" onClick={() => download("verity-demo.csv", demo)}>
                    <Download size={13} /> Exemple CSV
                  </button>
                </div>
                {batchText.length > 0 && (
                  <>
                    <p>
                      {filename} · {batchText.length} affirmations
                    </p>
                    <button className="primary" disabled={busy} onClick={runBatch}>
                      {batch.isPending ? "Analyse du lot…" : "Analyser le lot"}
                      <ArrowRight size={14} />
                    </button>
                    <div className="cm-table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>#</th>
                            <th>Affirmation</th>
                            <th>Signal</th>
                            <th>Score classe fausse</th>
                          </tr>
                        </thead>
                        <tbody>
                          {batchText.map((t, i) => (
                            <tr key={i}>
                              <td>{i + 1}</td>
                              <td title={t}>{t}</td>
                              <td>{batch.data ? names[batch.data[i].label] : "Non analysée"}</td>
                              <td>
                                {batch.data ? (batch.data[i].score * 100).toFixed(1) + "%" : "—"}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {batch.data && (
                      <button
                        className="secondary"
                        onClick={() =>
                          download(
                            "verity-resultats.csv",
                            encodeCSV([
                              ["text", "signal", "score_false_class", "reason", "version"],
                              ...batch.data!.map((r, i) => [
                                batchText[i],
                                names[r.label],
                                String(r.score),
                                r.reason || "",
                                r.version,
                              ]),
                            ]),
                          )
                        }
                      >
                        <Download size={14} /> Exporter les résultats CSV
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
            {tab === "model" && (
              <div className="model-view">
                <div className="eyebrow">PERFORMANCES MESURÉES, LIMITES EXPLICITES</div>
                <h3>Une baseline. Pas un arbitre de la vérité.</h3>
                {info.isLoading ? (
                  <p>Chargement…</p>
                ) : info.isError ? (
                  <div className="cm-alert">{info.error.message}</div>
                ) : (
                  info.data && (
                    <>
                      <p>
                        {info.data.name} · {info.data.corpus}
                        <br />
                        {info.data.trainCount.toLocaleString("fr")} affirmations d’entraînement ·{" "}
                        {info.data.validation.count} de validation · {info.data.test.count} de test
                        · {info.data.vocabularySize.toLocaleString("fr")} termes.
                      </p>
                      <div className="metrics">
                        <div>
                          <strong>{(info.data.test.accuracy * 100).toFixed(1)}%</strong>
                          <span>Exactitude test au seuil 50 %</span>
                        </div>
                        <div>
                          <strong>{(info.data.majorityTestAccuracy * 100).toFixed(1)}%</strong>
                          <span>Baseline classe majoritaire</span>
                        </div>
                        <div>
                          <strong>
                            {(info.data.test.report["1"]["f1-score"] * 100).toFixed(1)}%
                          </strong>
                          <span>F1 classe fausse</span>
                        </div>
                      </div>
                      <p>
                        Classes : « false / pants-fire » contre « true / mostly-true ». Les labels «
                        half-true / barely-true » sont exclus : ce modèle ne couvre pas la nuance
                        intermédiaire.
                        <br />
                        {info.data.duplicatesRemoved} doublons textuels retirés ;{" "}
                        {info.data.sharedTestSpeakers} locuteurs communs entre entraînement et test.
                      </p>
                      <h4>Abstention : ce qui est réellement mesuré</h4>
                      <p>
                        Sur le test, les seuils de score 35/65 seuls retiennent{" "}
                        {info.data.test.selectiveCount} / {info.data.test.count} affirmations (
                        {(info.data.test.selectiveCoverage * 100).toFixed(1)} %), avec{" "}
                        {(info.data.test.selectiveAccuracy * 100).toFixed(1)} % d’exactitude parmi
                        celles-ci. Cette mesure n’inclut pas les garde-fous de longueur et de
                        vocabulaire de l’interface. Elle ne signifie pas{" "}
                        {(info.data.test.selectiveAccuracy * 100).toFixed(1)} % de fiabilité sur vos
                        textes.
                      </p>
                      <div className="cm-table-scroll">
                        <table>
                          <thead>
                            <tr>
                              <th>Réel / prédit à 50 %</th>
                              <th>Plutôt vraie</th>
                              <th>Fausse</th>
                            </tr>
                          </thead>
                          <tbody>
                            {info.data.test.confusion.map((row, i) => (
                              <tr key={i}>
                                <td>{i === 0 ? "Plutôt vraie" : "Fausse"}</td>
                                {row.map((n, j) => (
                                  <td key={j}>{n}</td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <div className="warning">
                        <AlertTriangle size={20} />
                        <p>{info.data.limitations}</p>
                      </div>
                      <div className="verity-license">
                        <strong>Licence : recherche uniquement.</strong>
                        <p>
                          {info.data.license} Ce pilote n’est pas destiné à un déploiement
                          commercial. Remplacer le corpus et revalider le modèle avant un tel usage.
                        </p>
                      </div>
                      <a className="quiet" href={info.data.source} target="_blank" rel="noreferrer">
                        Publication LIAR · ACL 2017 <ArrowRight size={13} />
                      </a>
                      <button
                        className="quiet"
                        onClick={() =>
                          download(
                            "verity-evaluation.json",
                            JSON.stringify(info.data, null, 2),
                            "application/json",
                          )
                        }
                      >
                        <Download size={13} /> Exporter la fiche d’évaluation
                      </button>
                    </>
                  )
                )}
              </div>
            )}
          </div>
          <p className="under-panel">
            <ShieldCheck size={13} /> Analyse en mémoire ; les exports téléchargés contiennent vos
            textes et doivent rester confidentiels.
          </p>
        </section>
        <section className="verity-checklist">
          <div>
            <div className="eyebrow">APRÈS LE SCORE, L’ENQUÊTE</div>
            <h2>
              Quatre vérifications
              <br />
              que le modèle ne fait pas.
            </h2>
            <p>Aucune de ces étapes n’a été exécutée automatiquement.</p>
          </div>
          <ol>
            {[
              "Retrouver la source originale et sa date.",
              "Comparer avec des sources indépendantes et fiables.",
              "Examiner les données, les citations et le contexte complet.",
              "Chercher une vérification publiée, puis conserver les preuves.",
            ].map((s, i) => (
              <li key={s}>
                <span>0{i + 1}</span>
                <Check size={14} />
                {s}
              </li>
            ))}
          </ol>
        </section>
      </main>
      <footer>
        <span className="brand">
          <Newspaper size={20} />
          verity.
        </span>
        <span>Fake News Detection · Projet 03 / 03</span>
        <span>Pilote de recherche · aucune vérification factuelle</span>
      </footer>
    </div>
  );
}
