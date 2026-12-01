import { useState } from "react";
import { ShieldCheck, ArrowRight, Download, ExternalLink } from "lucide-react";
import { Button } from "../components/ui/button";
import { useNewsAnalyze, useNewsInfo } from "../queries/news";
import { download } from "../lib/csv";
export default function Verity() {
  const [text, setText] = useState("");
  const [tab, setTab] = useState("atelier");
  const analysis = useNewsAnalyze();
  const info = useNewsInfo();
  const r = analysis.data;
  const meta = info.data;
  const label =
    r?.label === "false_like"
      ? "Profil proche des annotations REFUTES"
      : r?.label === "true_like"
        ? "Profil proche des annotations SUPPORTS"
        : "Abstention : signaux insuffisants ou ambigus";
  return (
    <div className="cl-dashboard verity-workshop">
      <section className="atelier-intro">
        <div className="atelier-heading"><p className="cl-kicker">03 / AFFIRMATIONS</p><h1>Verity</h1><p>Examinez les mots d’une affirmation en anglais. Le modèle FEVER n’effectue aucune recherche de sources et ne vérifie pas les faits.</p></div>
        <img src="/images/claritylab/verity.webp" width="112" height="112" alt="" />
      </section>
      <div className="verity-tabs">
        <button
          onClick={() => setTab("atelier")}
          aria-pressed={tab === "atelier"}
        >
          Atelier
        </button>
        <button
          onClick={() => setTab("modele")}
          aria-pressed={tab === "modele"}
        >
          Modèle & évaluation
        </button>
      </div>
      {tab === "atelier" ? (
        <>
          <div className="verity-grid">
            <section className="verity-panel">
              <div className="cl-kicker">01 / VOTRE AFFIRMATION</div>
              <h2>Un texte en anglais</h2>
              <p>
                10 à 5 000 caractères. Les textes longs ou hors vocabulaire
                peuvent entraîner une abstention.
              </p>
              <label htmlFor="verity-text">Affirmation à explorer</label>
              <textarea
                aria-label="Affirmation à explorer"
                id="verity-text"
                value={text}
                maxLength={5000}
                onChange={(e) => {
                  setText(e.target.value);
                  analysis.reset();
                }}
                placeholder="Enter a short English claim…"
                rows={7}
              />
              <div className="verity-input-footer">
                <button
                  onClick={() => {
                    setText(
                      "The Eiffel Tower is located in Paris and was built in the nineteenth century.",
                    );
                    analysis.reset();
                  }}
                >
                  Utiliser un exemple
                </button>
                <span>{text.length} / 5 000</span>
              </div>
              <Button
                disabled={analysis.isPending || text.trim().length < 10}
                onClick={() => analysis.mutate({ text })}
              >
                {analysis.isPending
                  ? "Analyse en cours…"
                  : "Explorer les signaux"}
                <ArrowRight size={16} />
              </Button>
              {analysis.error && (
                <p className="cl-error" role="alert">
                  {analysis.error.message}
                </p>
              )}
            </section>
            <section className="verity-panel">
              <div className="cl-kicker">02 / LECTURE DU RÉSULTAT</div>
              {r ? (
                <>
                  <h2>{label}</h2>
                  <div className="verity-score">
                    {Math.round(r.score * 100)}
                    <small>/100</small>
                  </div>
                  <p>
                    Score orienté REFUTES, non calibré. Ce n’est pas une
                    probabilité que l’affirmation soit fausse.
                  </p>
                  <div className="verity-metrics">
                    <span>
                      Vocabulaire reconnu
                      <strong>{Math.round(r.coverage * 100)} %</strong>
                    </span>
                    <span>
                      Mots reconnus<strong>{r.known}</strong>
                    </span>
                  </div>
                  {r.reason && (
                    <div className="cl-alert">
                      {
                        {
                          too_short: "Trop peu de mots reconnus.",
                          low_coverage: "Vocabulaire trop éloigné du corpus.",
                          long_text: "Texte trop long pour cette baseline.",
                          ambiguous:
                            "Score dans la zone d’incertitude (35–65).",
                        }[r.reason]
                      }
                    </div>
                  )}
                  <h3>Contributions lexicales</h3>
                  <p>
                    Une contribution positive pousse le score vers REFUTES ; une
                    négative vers SUPPORTS. Aucune n’est une preuve.
                  </p>
                  <div className="verity-terms">
                    {r.terms.map((t) => (
                      <span key={t.word}>
                        {t.word}
                        <small>
                          {t.contribution >= 0 ? "+" : ""}
                          {t.contribution.toFixed(3)}
                        </small>
                      </span>
                    ))}
                  </div>
                  <Button
                    variant="outline"
                    onClick={() =>
                      download(
                        "verity-signaux.json",
                        JSON.stringify(
                          {
                            text,
                            result: r,
                            notice:
                              "Statistical lexical signal, not factual verification",
                            model: meta,
                          },
                          null,
                          2,
                        ),
                        "application/json",
                      )
                    }
                  >
                    <Download size={15} />
                    Exporter le résultat
                  </Button>
                </>
              ) : (
                <div className="verity-empty">
                  <ShieldCheck size={38} />
                  <h2>Votre lecture commence ici.</h2>
                  <p>
                    Un score, ses contributions et ses limites. Aucun verdict
                    automatique.
                  </p>
                </div>
              )}
            </section>
          </div>
          <div className="cl-alert">
            <ShieldCheck size={21} />
            <div>
              <strong>Une vérification indépendante reste nécessaire.</strong>
              <p>
                Consultez la source originale, la date, le contexte et des
                sources indépendantes. FEVER contient des affirmations dérivées
                de Wikipedia, pas des articles d’actualité.
              </p>
            </div>
          </div>
        </>
      ) : (
        <section className="verity-panel">
          {meta ? (
            <>
              <div className="cl-kicker">{meta.version}</div>
              <h2>{meta.corpus}</h2>
              <p>
                {meta.name} · {meta.vocabularySize.toLocaleString("fr-FR")} mots
              </p>
              <div className="verity-metrics">
                <span>
                  Entraînement
                  <strong>{meta.trainCount.toLocaleString("fr-FR")}</strong>
                </span>
                <span>
                  Test indépendant officiel
                  <strong>{meta.test.count.toLocaleString("fr-FR")}</strong>
                </span>
                <span>
                  Exactitude test
                  <strong>{(meta.test.accuracy * 100).toFixed(1)} %</strong>
                </span>
                <span>
                  Baseline majoritaire
                  <strong>
                    {(meta.majorityTestAccuracy * 100).toFixed(1)} %
                  </strong>
                </span>
              </div>
              <h3>Abstention et couverture</h3>
              <p>
                {(meta.test.selectiveCoverage * 100).toFixed(1)} % des textes
                test ont un résultat accepté après tous les garde-fous.
                Exactitude sur ce sous-ensemble :{" "}
                {((meta.test.selectiveAccuracy || 0) * 100).toFixed(1)} %. Cela
                ne garantit pas vos résultats.
              </p>
              <h3>Protocole</h3>
              <p>
                Splits officiels train, paper_dev et paper_test. Déduplication
                normalisée entre splits ; entraînement exclusivement sur train.
                NOT ENOUGH INFO exclu. Seuils de pilote 35/65 non calibrés.
                Entités et gabarits peuvent être partagés entre splits.
              </p>
              <h3>Limites</h3>
              <p>{meta.limitations}</p>
              <h3>Attribution et licence</h3>
              <p>{meta.authors}</p>
              <p>{meta.license}</p>
              <div className="cl-actions">
                <a href={meta.source} target="_blank" rel="noreferrer">
                  Publication originale <ExternalLink size={14} />
                </a>
                <a href="/licenses/fever.txt">Conditions et modifications</a>
                <a href="/models/fever-text-lr.json" download>
                  Artefact du modèle (CC BY-SA)
                </a>
              </div>
            </>
          ) : (
            <p>
              {info.error
                ? "Fiche modèle indisponible. Réessayez."
                : "Chargement de la fiche…"}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
