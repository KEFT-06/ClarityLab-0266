import { useMemo, useState } from "react";
import {
  Combine,
  ArrowRight,
  ArrowUpRight,
  Upload,
  Download,
  ShieldCheck,
  SlidersHorizontal,
  Check,
  FileText,
  GitCompareArrows,
  Undo2,
  AlertTriangle,
  X,
  Layers,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useContactsAnalyze, useContactsInfo } from "../queries/contacts";
import {
  readContactsCSV,
  encodeCSV,
  digestRow,
  resolveDecisions,
  sampleContacts,
  type ContactFile,
  type Decision,
} from "../lib/contacts-csv";
import { download } from "../lib/csv";
type Mapping = { name: number; email: number; address: number };
type Tab = "import" | "review" | "export" | "model";
export default function ClearMatch() {
  const [tab, setTab] = useState<Tab>("import"),
    [file, setFile] = useState<ContactFile | null>(null),
    [filename, setFilename] = useState(""),
    [mapping, setMapping] = useState<Mapping>({ name: -1, email: -1, address: -1 }),
    [threshold, setThreshold] = useState(0.8),
    [error, setError] = useState(""),
    [working, setWorking] = useState(false),
    [decisions, setDecisions] = useState<Record<string, Decision>>({}),
    [page, setPage] = useState(0),
    [filter, setFilter] = useState("all"),
    [confirmExport, setConfirmExport] = useState(false);
  const analyze = useContactsAnalyze(),
    info = useContactsInfo();
  const pairs = analyze.data?.pairs || [];
  const reviewed = Object.keys(decisions).length;
  const filtered = pairs.filter(
    (p) =>
      filter === "all" ||
      (filter === "pending" && !decisions[p.key]) ||
      (filter === "exact" && p.exact),
  );
  const visible = filtered.slice(page * 10, page * 10 + 10);
  const resolution = useMemo(() => {
    try {
      return {
        value: resolveDecisions(file?.rows.length || 0, Object.values(decisions)),
        error: "",
      };
    } catch (e) {
      return { value: null, error: (e as Error).message };
    }
  }, [file, decisions]);
  function load(text: string, name: string) {
    try {
      const f = readContactsCSV(text);
      setFile(f);
      setFilename(name);
      const find = (names: string[]) =>
        f.headers.findIndex((h) => names.includes(h.trim().toLowerCase()));
      setMapping({
        name: find(["name", "nom", "full_name", "fullname"]),
        email: find(["email", "e-mail", "mail"]),
        address: find(["address", "adresse", "street_address"]),
      });
      setError("");
      setDecisions({});
      setConfirmExport(false);
      analyze.reset();
      setTab("import");
      setPage(0);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function run() {
    if (!file) return;
    setError("");
    setWorking(true);
    setDecisions({});
    setConfirmExport(false);
    analyze.reset();
    try {
      if (mapping.name < 0 && mapping.email < 0 && mapping.address < 0)
        throw new Error("Associez au moins une colonne.");
      const contacts = await Promise.all(
        file.rows.map(async (row, id) => {
          const c = {
            id,
            name: mapping.name >= 0 ? row[mapping.name] : "",
            email: mapping.email >= 0 ? row[mapping.email] : "",
            address: mapping.address >= 0 ? row[mapping.address] : "",
            digest: await digestRow(row),
          };
          if (c.name.length > 300 || c.email.length > 300 || c.address.length > 600)
            throw new Error("Nom/email : 300 caractères maximum ; adresse : 600.");
          return c;
        }),
      );
      await analyze.mutateAsync({ contacts, threshold });
      setTab("review");
      setPage(0);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setWorking(false);
    }
  }
  function decide(key: string, a: number, b: number, keep: number | null) {
    setDecisions((d) => ({ ...d, [key]: { a, b, keep } }));
    setConfirmExport(false);
  }
  function undo(key: string) {
    setDecisions((d) => {
      const next = { ...d };
      delete next[key];
      return next;
    });
    setConfirmExport(false);
  }
  function reset() {
    setFile(null);
    setFilename("");
    setDecisions({});
    setError("");
    setConfirmExport(false);
    analyze.reset();
    setTab("import");
  }
  function journal() {
    if (!file || !analyze.data || !resolution.value) return;
    download(
      "clearmatch-journal.json",
      JSON.stringify(
        {
          version: analyze.data.version,
          source: filename,
          headers: file.headers,
          mapping,
          threshold: analyze.data.threshold,
          createdAt: new Date().toISOString(),
          rules:
            "Les valeurs des lignes conservées ne sont pas fusionnées. CSV sécurisé contre les formules : apostrophe ajoutée si nécessaire.",
          decisions: Object.entries(decisions).map(([key, d]) => ({
            pair: key,
            lineA: d.a + 2,
            lineB: d.b + 2,
            keep: d.keep === null ? null : d.keep + 2,
            finalLineA: resolution.value!.roots[d.a] + 2,
            finalLineB: resolution.value!.roots[d.b] + 2,
          })),
          removedLines: resolution.value.removed.map((i) => i + 2),
          originalRows: file.rows,
        },
        null,
        2,
      ),
      "application/json",
    );
  }
  const cell = (id: number, col: number) =>
    col >= 0 ? file?.rows[id]?.[col] || "—" : "Non associé";
  return (
    <div className="cm">
      <header>
        <a className="brand" href="/clearmatch">
          <Combine size={25} />
          clearmatch<span className="brand-dot">.</span>
        </a>
        <span className="cm-header-note">DATA DUPLICATION REMOVAL</span>
        <span className="version">
          <span className="live-dot" /> Pilote · v1.0
        </span>
      </header>
      <main>
        <section className="cm-hero atelier-intro">
          <div className="atelier-heading"><p className="cl-kicker">02 / CONTACTS</p><h1>ClearMatch</h1><p>Importez un CSV, comparez les contacts similaires et choisissez les doublons à retirer de l’export. L’original reste intact.</p></div>
          <img src="/images/claritylab/clearmatch.webp" width="112" height="112" alt="" />
        </section>
        <section className="workspace cm-workspace">
          <div className="section-heading">
            <div>
              <div className="eyebrow">L’ATELIER CLEARMATCH</div>
              <h2>Comparer les contacts</h2>
            </div>
            {file && (
              <button className="quiet" onClick={reset}>
                <X size={14} /> Effacer la session
              </button>
            )}
          </div>
          <div className="panel">
            <div className="tabs cm-tabs">
              {(
                [
                  { key: "import", label: "01 · Import", Icon: Upload },
                  { key: "review", label: "02 · Revue", Icon: GitCompareArrows },
                  { key: "export", label: "03 · Export", Icon: Download },
                  { key: "model", label: "Le modèle", Icon: SlidersHorizontal },
                ] as const
              ).map(({ key, label, Icon }) => (
                <button
                  key={key}
                  className={tab === key ? "active" : ""}
                  disabled={(key === "review" || key === "export") && !analyze.data}
                  onClick={() => setTab(key)}
                >
                  <Icon size={14} />
                  {label}
                </button>
              ))}
            </div>
            {error && (
              <div className="cm-alert" role="alert">
                <AlertTriangle size={16} />
                {error}
              </div>
            )}
            {tab === "import" && (
              <div className="cm-import">
                <div className="cm-import-left">
                  <div className="eyebrow">COMMENCEZ PAR VOTRE FICHIER</div>
                  <h3>Un fichier. Toutes ses nuances.</h3>
                  <p>
                    Importez vos contacts au format CSV UTF-8, séparateur virgule. Vos colonnes
                    supplémentaires restent dans l’export.
                  </p>
                  <label className="drop-zone">
                    <span className="upload-icon">
                      <Upload size={25} />
                    </span>
                    <strong>{file ? filename : "Choisir un fichier CSV"}</strong>
                    <span>2 à 500 contacts · 30 colonnes · 1 Mo maximum</span>
                    <input
                      aria-label="Importer les contacts CSV"
                      type="file"
                      accept=".csv,text/csv"
                      disabled={working}
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          if (f.size > 1000000)
                            throw new Error("Fichier trop volumineux : 1 Mo maximum.");
                          load(await f.text(), f.name);
                        } catch (err) {
                          setError((err as Error).message);
                        }
                        e.target.value = "";
                      }}
                    />
                    <span className="drop-button">
                      {file ? "Remplacer le fichier" : "Parcourir les fichiers"}
                      <ArrowUpRight size={13} />
                    </span>
                  </label>
                  <div className="cm-examples">
                    <button
                      className="quiet"
                      onClick={() => load(sampleContacts, "contacts-demo.csv")}
                    >
                      Essayer les contacts de démonstration <ArrowRight size={13} />
                    </button>
                    <button
                      className="quiet"
                      onClick={() => download("contacts-demo.csv", sampleContacts)}
                    >
                      Télécharger l’exemple <Download size={13} />
                    </button>
                  </div>
                  <div className="cm-callout">
                    <ShieldCheck size={18} />
                    <p>
                      L’original n’est jamais modifié. Seuls les champs associés et une empreinte de
                      chaque ligne sont envoyés pour l’analyse ; le fichier complet reste dans votre
                      navigateur.
                    </p>
                  </div>
                </div>
                <div className="cm-settings">
                  <h3>Les champs à comparer</h3>
                  <p className="cm-subtle">Associez vos colonnes au modèle.</p>
                  {(["name", "email", "address"] as const).map((key) => (
                    <div className="mapping-field" key={key}>
                      <label htmlFor={"map-" + key}>
                        {key === "name"
                          ? "Nom du contact"
                          : key === "email"
                            ? "Adresse email"
                            : "Adresse postale"}
                        <span>{key === "email" ? "Règle d’égalité" : "Signal ML"}</span>
                      </label>
                      <select
                        aria-label={"Colonne " + key}
                        id={"map-" + key}
                        disabled={!file || working}
                        value={mapping[key]}
                        onChange={(e) => {
                          setMapping((m) => ({ ...m, [key]: Number(e.target.value) }));
                          analyze.reset();
                          setDecisions({});
                          setConfirmExport(false);
                        }}
                      >
                        <option value={-1}>Non associé</option>
                        {file?.headers.map((h, i) => (
                          <option key={i} value={i}>
                            {h}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                  <div className="cm-threshold">
                    <label htmlFor="threshold">
                      Seuil de suggestion ML <strong>{Math.round(threshold * 100)}%</strong>
                    </label>
                    <input
                      aria-label="Seuil de suggestion ML"
                      id="threshold"
                      type="range"
                      min="30"
                      max="99"
                      step="1"
                      value={Math.round(threshold * 100)}
                      disabled={working}
                      onChange={(e) => {
                        setThreshold(Number(e.target.value) / 100);
                        analyze.reset();
                        setDecisions({});
                        setConfirmExport(false);
                      }}
                    />
                    <div>
                      <span>Plus de suggestions</span>
                      <span>Plus sélectif</span>
                    </div>
                    <p>
                      Les lignes identiques et emails identiques restent proposés quel que soit le
                      seuil. Un email partagé ne prouve pas qu’il s’agit de la même personne.
                    </p>
                  </div>
                  <button
                    className="primary analyze-button"
                    disabled={!file || working}
                    onClick={run}
                  >
                    <Combine size={17} />
                    {working ? "Recherche des rapprochements…" : "Trouver les doublons"}
                    <ArrowRight size={16} />
                  </button>
                  <span className="cm-subtle cm-footnote">Aucune suppression automatique.</span>
                </div>
                {file && (
                  <div className="cm-preview">
                    <div className="editor-heading">
                      <h4>
                        Aperçu · {file.rows.length} contacts · {file.headers.length} colonnes
                      </h4>
                      <span className="cm-subtle">5 premières lignes</span>
                    </div>
                    <div className="cm-table-scroll">
                      <table>
                        <thead>
                          <tr>
                            <th>Repère CSV*</th>
                            {file.headers.map((h, i) => (
                              <th key={i}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {file.rows.slice(0, 5).map((row, i) => (
                            <tr key={i}>
                              <td>{i + 2}</td>
                              {row.map((v, j) => (
                                <td key={j}>{v || "—"}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            )}
            {tab === "review" && analyze.data && file && (
              <div className="cm-review">
                <div className="cm-summary">
                  <div>
                    <strong>{file.rows.length}</strong>
                    <span>Contacts importés</span>
                  </div>
                  <div>
                    <strong>{analyze.data.matchedCount}</strong>
                    <span>Paires proposées</span>
                  </div>
                  <div>
                    <strong>
                      {reviewed}
                      <small>/{pairs.length}</small>
                    </strong>
                    <span>Décisions prises</span>
                  </div>
                  <div>
                    <strong>{resolution.value?.removed.length ?? "—"}</strong>
                    <span>Retraits validés</span>
                  </div>
                </div>
                <div className="cm-review-toolbar">
                  <div>
                    <h3>Comparer avant de décider.</h3>
                    <p>
                      {analyze.data.candidateCount.toLocaleString("fr")} paires candidates sur{" "}
                      {analyze.data.totalPossible.toLocaleString("fr")} possibles. Les paires non
                      candidates ne sont pas examinées.
                    </p>
                  </div>
                  <select
                    aria-label="Filtrer les rapprochements"
                    value={filter}
                    onChange={(e) => {
                      setFilter(e.target.value);
                      setPage(0);
                    }}
                  >
                    <option value="all">Toutes les paires</option>
                    <option value="pending">À examiner</option>
                    <option value="exact">Lignes identiques</option>
                  </select>
                </div>
                {analyze.data.truncated && (
                  <div className="cm-alert">
                    <AlertTriangle size={16} />
                    Plus de 500 suggestions : seules les 500 premières sont affichées. Les autres
                    contacts sont conservés ; analysez des lots plus petits.
                  </div>
                )}
                {resolution.error && (
                  <div className="cm-alert" role="alert">
                    <AlertTriangle size={16} />
                    {resolution.error}
                  </div>
                )}
                {!filtered.length && (
                  <div className="cm-empty">
                    <Layers size={35} />
                    <h3>
                      {pairs.length
                        ? "Toutes les paires de ce filtre sont examinées."
                        : "Aucune paire proposée à ce seuil."}
                    </h3>
                    <p>
                      Ce résultat ne garantit pas l’absence de doublons. Les contacts restent tous
                      conservés.
                    </p>
                  </div>
                )}
                {visible.map((p) => {
                  const d = decisions[p.key];
                  return (
                    <article className={"pair-card " + (d ? "reviewed" : "")} key={p.key}>
                      <div className="pair-top">
                        <div className="pair-tags">
                          <span className={p.exact ? "exact-tag" : "ml-tag"}>
                            {p.exact
                              ? "Lignes identiques"
                              : p.sameEmail
                                ? "Email identique · règle"
                                : "Rapprochement ML"}
                          </span>
                          <span className="pair-score">
                            Score ML <strong>{(p.score * 100).toFixed(1)}%</strong>
                          </span>
                        </div>
                        {d ? (
                          <button className="quiet" onClick={() => undo(p.key)}>
                            <Undo2 size={12} /> Annuler la décision
                          </button>
                        ) : (
                          <span className="cm-subtle">À examiner</span>
                        )}
                      </div>
                      <div className="pair-columns">
                        {[p.a, p.b].map((id, side) => (
                          <div className="contact-record" key={id}>
                            <div className="record-header">
                              <span className="avatar">
                                {cell(id, mapping.name).slice(0, 2).toUpperCase()}
                              </span>
                              <div>
                                <strong>{cell(id, mapping.name)}</strong>
                                <span>
                                  Repère CSV {id + 2} · Contact {side === 0 ? "A" : "B"}
                                </span>
                              </div>
                              {d?.keep === id && (
                                <span className="keep-badge">
                                  <Check size={12} /> Conservé
                                </span>
                              )}
                            </div>
                            <dl>
                              <div>
                                <dt>Email</dt>
                                <dd>{cell(id, mapping.email)}</dd>
                              </div>
                              <div>
                                <dt>Adresse</dt>
                                <dd>{cell(id, mapping.address)}</dd>
                              </div>
                            </dl>
                            <details>
                              <summary>Voir toutes les colonnes</summary>
                              <dl>
                                {file.headers.map((h, j) => (
                                  <div key={j}>
                                    <dt>{h}</dt>
                                    <dd>{file.rows[id][j] || "—"}</dd>
                                  </div>
                                ))}
                              </dl>
                            </details>
                          </div>
                        ))}
                      </div>
                      <div className="pair-evidence">
                        <span>Nom : {Math.round(p.nameSimilarity * 100)}% similaire</span>
                        <span>Adresse : {Math.round(p.addressSimilarity * 100)}% similaire</span>
                        {p.sameEmail && <span>Email identique</span>}
                        <details>
                          <summary>Contributions ML</summary>
                          <div>
                            {p.contributions.map((c, i) => (
                              <span key={i}>
                                {c.name} : {c.contribution >= 0 ? "+" : ""}
                                {c.contribution.toFixed(2)}
                              </span>
                            ))}
                          </div>
                          <p>
                            Contributions au log-score, pas preuves d’identité. Score non calibré.
                          </p>
                        </details>
                      </div>
                      <div className="pair-actions">
                        {!d ? (
                          <>
                            <button onClick={() => decide(p.key, p.a, p.b, p.a)}>
                              <Check size={13} /> Conserver A, retirer B
                            </button>
                            <button onClick={() => decide(p.key, p.a, p.b, p.b)}>
                              <Check size={13} /> Conserver B, retirer A
                            </button>
                            <button
                              className="distinct"
                              onClick={() => decide(p.key, p.a, p.b, null)}
                            >
                              Contacts distincts
                            </button>
                          </>
                        ) : (
                          <span className="decision-label">
                            <Check size={14} />
                            {d.keep === null
                              ? "Contacts déclarés distincts · les deux restent conservés"
                              : `Retrait validé : ligne ${d.keep === p.a ? p.b + 2 : p.a + 2}. Ligne ${d.keep + 2} choisie comme référence.`}
                          </span>
                        )}
                      </div>
                    </article>
                  );
                })}
                <div className="cm-pagination">
                  <span>
                    {filtered.length} paires dans ce filtre · page {page + 1} /{" "}
                    {Math.max(1, Math.ceil(filtered.length / 10))}
                  </span>
                  <div>
                    <button
                      aria-label="Page précédente"
                      disabled={page === 0}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronLeft size={15} />
                    </button>
                    <button
                      aria-label="Page suivante"
                      disabled={(page + 1) * 10 >= filtered.length}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      <ChevronRight size={15} />
                    </button>
                  </div>
                </div>
                <div className="cm-review-bottom">
                  <p>
                    Une décision reste réversible jusqu’au téléchargement. Les valeurs ne sont pas
                    fusionnées.
                  </p>
                  <button className="primary" onClick={() => setTab("export")}>
                    Préparer l’export <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            )}
            {tab === "export" && file && analyze.data && (
              <div className="cm-export">
                <div className="export-icon">
                  <FileText size={36} />
                </div>
                <div className="eyebrow">UNE COPIE NETTOYÉE, UN ORIGINAL INTACT</div>
                <h3>Vos décisions. Votre nouveau fichier.</h3>
                {resolution.error ? (
                  <div className="cm-alert" role="alert">
                    <AlertTriangle size={16} />
                    {resolution.error}
                    <button className="quiet" onClick={() => setTab("review")}>
                      Retour à la revue
                    </button>
                  </div>
                ) : (
                  resolution.value && (
                    <>
                      <div className="cm-summary">
                        <div>
                          <strong>{file.rows.length}</strong>
                          <span>Avant</span>
                        </div>
                        <div>
                          <strong>{resolution.value.kept.length}</strong>
                          <span>Après</span>
                        </div>
                        <div>
                          <strong>{resolution.value.removed.length}</strong>
                          <span>Lignes retirées</span>
                        </div>
                      </div>
                      <p>
                        {pairs.length - reviewed} paires sans décision. Les contacts sans retrait
                        validé restent conservés.
                        <br />
                        Toutes les colonnes sont reprises ; aucune valeur n’est fusionnée ou
                        complétée.
                      </p>
                      {resolution.value.removed.length > 0 && (
                        <div className="cm-export-list">
                          <h4>Retraits prévus</h4>
                          {resolution.value.removed.map((i) => (
                            <div key={i}>
                              <span>
                                Ligne {i + 2} · {cell(i, mapping.name)}
                              </span>
                              <ArrowRight size={13} />
                              <span>Référence finale : ligne {resolution.value!.roots[i] + 2}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <label className="cm-confirm">
                        <input
                          aria-label="Confirmer les retraits avant téléchargement"
                          type="checkbox"
                          checked={confirmExport}
                          onChange={(e) => setConfirmExport(e.target.checked)}
                        />
                        <span>
                          J’ai vérifié les retraits ci-dessus et souhaite télécharger cette copie.
                        </span>
                      </label>
                      <div className="cm-export-buttons">
                        <button
                          className="primary"
                          disabled={!confirmExport}
                          onClick={() =>
                            download(
                              "contacts-clearmatch.csv",
                              encodeCSV([
                                file.headers,
                                ...resolution.value!.kept.map((i) => file.rows[i]),
                              ]),
                            )
                          }
                        >
                          <Download size={16} /> Télécharger le CSV nettoyé
                        </button>
                        <button className="secondary" onClick={journal}>
                          <FileText size={15} /> Journal des décisions
                        </button>
                      </div>
                      <p className="small-note">
                        Le journal contient les données originales : conservez-le comme un fichier
                        confidentiel.
                        <br />
                        Protection tableur : une apostrophe est ajoutée devant les cellules pouvant
                        être interprétées comme une formule.
                      </p>
                    </>
                  )
                )}
              </div>
            )}
            {tab === "model" && (
              <div className="model-view">
                <div className="eyebrow">LE MODÈLE, SANS BOÎTE NOIRE</div>
                <h3>Apprendre à rapprocher. Pas à décider à votre place.</h3>
                {info.isLoading ? (
                  <p>Chargement de la fiche…</p>
                ) : info.isError ? (
                  <p className="error">Fiche indisponible : {info.error.message}</p>
                ) : (
                  info.data && (
                    <>
                      <p>
                        {info.data.name} · {info.data.corpus}
                        <br />
                        {info.data.trainRows} contacts d’entraînement / {info.data.trainEntities}{" "}
                        entités · {info.data.testRows} contacts de test / {info.data.testEntities}{" "}
                        entités distinctes.
                      </p>
                      <div className="metrics">
                        <div>
                          <strong>{(info.data.report["1"].precision * 100).toFixed(1)}%</strong>
                          <span>Précision sur candidats</span>
                        </div>
                        <div>
                          <strong>{(info.data.pipelineRecall * 100).toFixed(1)}%</strong>
                          <span>Rappel du pipeline complet</span>
                        </div>
                        <div>
                          <strong>{(info.data.candidateRecall * 100).toFixed(1)}%</strong>
                          <span>Rappel du filtrage</span>
                        </div>
                      </div>
                      <p>
                        {info.data.testPairs} paires candidates évaluées au seuil{" "}
                        {info.data.threshold * 100}%. {info.data.confusionMatrix[1][1]} vrais
                        positifs, {info.data.confusionMatrix[0][1]} faux positifs et{" "}
                        {info.data.confusionMatrix[1][0]} faux négatifs parmi les candidats.
                        <br />
                        Les performances du benchmark ne garantissent pas celles de vos fichiers.
                      </p>
                      <div className="warning">
                        <AlertTriangle size={20} />
                        <p>{info.data.limitations}</p>
                      </div>
                      <a className="quiet" href={info.data.source} target="_blank" rel="noreferrer">
                        Voir la documentation FEBRL <ArrowUpRight size={14} />
                      </a>
                    </>
                  )
                )}
              </div>
            )}
          </div>
          <p className="under-panel">
            <ShieldCheck size={13} /> Ne reposez jamais une suppression sur le score seul. Vérifiez
            les colonnes et les conflits.
          </p>
          <p className="cm-subtle">
            Repères de lignes : en-tête = 1, puis contacts dans l’ordre d’import. Les lignes vides
            sont ignorées ; les champs multilignes comptent comme un seul contact.
          </p>
        </section>
        <section className="cm-method">
          <div className="section-title">
            <div className="eyebrow">UNE MÉTHODE, TROIS GARDES-FOUS</div>
            <h2>
              La clarté n’a pas besoin
              <br />
              de raccourcis.
            </h2>
          </div>
          <div className="benefit-grid">
            <article>
              <div className="benefit-icon">
                <SlidersHorizontal size={23} />
              </div>
              <h3>Un modèle réellement entraîné</h3>
              <p>
                Similarités du nom et de l’adresse, valeurs manquantes et coefficients appris sur
                des paires annotées.
              </p>
            </article>
            <article>
              <div className="benefit-icon">
                <GitCompareArrows size={23} />
              </div>
              <h3>Chaque différence reste visible</h3>
              <p>
                Une revue côte à côte et toutes les colonnes disponibles. Même adresse ne veut pas
                dire même personne.
              </p>
            </article>
            <article>
              <div className="benefit-icon">
                <ShieldCheck size={23} />
              </div>
              <h3>Une sortie traçable</h3>
              <p>
                Annulez vos décisions, prévisualisez les retraits et gardez un journal avec votre
                fichier original.
              </p>
            </article>
          </div>
        </section>
      </main>
      <footer>
        <span className="brand">
          <Combine size={20} />
          clearmatch.
        </span>
        <span>Contact Deduplication · Projet 02 / 03</span>
        <span>Version pilote · validation terrain requise</span>
      </footer>
    </div>
  );
}
