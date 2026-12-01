import { useState } from "react";
import { Link } from "wouter";
import { useInventory } from "../queries/gestion";
import { useAlerts, useForecast, useReviewAlert } from "../queries/gestion-analysis";
const num = (n: number) => n.toLocaleString("fr-FR", { maximumFractionDigits: 2 });
const pct = (n: number | null) => (n === null ? "non défini" : `${num(n * 100)} %`);
export function Forecasts() {
  const inventory = useInventory();
  const [id, setId] = useState("");
  const query = useForecast(id || inventory.data?.[0]?.id || "");
  const data = query.data,
    result = data?.forecast,
    risk = data?.risk;
  return (
    <>
      <section className="ops-panel">
        <h2>Prévision à 14 jours</h2>
        <p>
          Demande prévue après la dernière vente enregistrée : le 1er au 14 novembre 2026 pour le
          jeu démo. Ce n’est pas une projection à partir de la date actuelle.
        </p>
        {inventory.error && <p role="alert">{inventory.error.message}</p>}
        {inventory.isPending && <output>Chargement des produits…</output>}
        {inventory.data?.length === 0 && <p>Aucun produit.</p>}
        {!!inventory.data?.length && (
          <label>
            Produit
            <select
              aria-label="Produit à prévoir"
              value={id || inventory.data[0]!.id}
              onChange={(e) => setId(e.target.value)}
            >
              {inventory.data.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name}
                </option>
              ))}
            </select>
          </label>
        )}
        {query.isFetching && <output>Calcul et backtesting…</output>}
        {query.error && <p role="alert">{query.error.message}</p>}
        {data && !result && (
          <p>Historique trop court ou discontinu : au moins 150 jours consécutifs requis.</p>
        )}
        {result && (
          <>
            <h3>
              {result.chosen === "ridge" ? "Régression Ridge" : "Naïf saisonnier"} retenu sur
              validation
            </h3>
            <p>
              {result.version} · λ = {result.lambda}. Début : {result.start} · entraînement initial
              jusqu’au {result.initialTrainingEnd} · validation jusqu’au {result.validationEnd} ·
              réentraînement final jusqu’au {result.refitEnd}.
            </p>
            <p>Demande attendue · pas d’intervalle de confiance calibré.</p>
            <div className="ops-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Prévision (unités)</th>
                  </tr>
                </thead>
                <tbody>
                  {result.daily.map((d) => (
                    <tr key={d.date}>
                      <td>{d.date}</td>
                      <td>{num(d.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
      {result && (
        <section className="ops-panel ops-gap">
          <h2>Évaluation chronologique</h2>
          <p>
            Fenêtres non chevauchantes de 14 jours ; à chaque origine, seuls les jours passés sont
            utilisés. Choix du modèle sur la validation, comparaison ensuite sur la période test.
            WAPE non défini si la demande observée totale vaut zéro.
          </p>
          <div className="ops-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Période</th>
                  <th>Modèle</th>
                  <th>MAE (unités)</th>
                  <th>WAPE</th>
                  <th>Jours</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ["Validation", "Ridge", result.validation.ridge],
                    ["Validation", "Naïf hebdomadaire", result.validation.baseline],
                    ["Test", "Ridge", result.test.ridge],
                    ["Test", "Naïf hebdomadaire", result.test.baseline],
                  ] as const
                ).map(([period, name, m]) => (
                  <tr key={period + name}>
                    <td>{period}</td>
                    <td>{name}</td>
                    <td>{m.mae === null ? "—" : num(m.mae)}</td>
                    <td>{pct(m.wape)}</td>
                    <td>{m.observations}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      {risk && data && (
        <section className="ops-panel ops-gap">
          <h2>Risque de rupture</h2>
          <p>
            Stock SQL : {data.product.stock} u. · demande prévue 14 j : {num(risk.demand14)} u. ·
            délai {data.supplier?.leadDays} j ({data.supplier?.name}) · demande pendant le délai :{" "}
            {num(risk.leadDemand)} u.
          </p>
          <p>
            <strong>
              {risk.depletionDate
                ? `Risque détecté le ${risk.depletionDate}`
                : "Pas de rupture signalée à 14 jours"}
            </strong>{" "}
            ·{" "}
            {risk.beforeDelivery
              ? "Couverture insuffisante pendant le délai"
              : risk.leadCovered
                ? "Demande couverte pendant le délai"
                : "Délai hors horizon"}
            .
          </p>
          <p>
            Premier jour où Σ demande prévue &gt; stock disponible, sans réceptions futures ni
            réservations. Stocks et ventes synthétiques : aucune validation terrain.
          </p>
        </section>
      )}
    </>
  );
}
const statuses = {
  new: "Nouvelle",
  reviewing: "En cours",
  resolved: "Résolue",
  false_positive: "Faux positif",
} as const;
export function Anomalies({ canWrite }: { canWrite: boolean }) {
  const query = useAlerts(),
    review = useReviewAlert();
  const [filter, setFilter] = useState("all");
  const data = query.data;
  const filtered = data?.alerts.filter((a) => filter === "all" || a.status === filter);
  return (
    <section className="ops-panel">
      <span className="ops-tag warning">RÈGLES EXPLICABLES</span>
      <h2>Une anomalie n’est pas une preuve de fraude.</h2>
      <p>
        Comparez les données déclenchantes avant de qualifier une alerte. Aucun modèle statistique
        de fraude n’est activé.
      </p>
      {query.isPending && <output>Calcul des alertes…</output>}
      {query.error && <p role="alert">{query.error.message}</p>}
      {review.error && <p role="alert">{review.error.message}</p>}
      {data && (
        <>
          <p>
            Évaluation ventes synthétiques : {data.salesEval.truePositive}/{data.salesEval.injected}{" "}
            anomalies injectées retrouvées · {data.salesEval.flagged} alertes · précision{" "}
            {pct(data.salesEval.precision)} · rappel {pct(data.salesEval.recall)}.
          </p>
          <label>
            Filtrer par état
            <select
              aria-label="État des alertes"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            >
              <option value="all">Tous</option>
              {Object.entries(statuses).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {filtered?.length === 0 && <p>Aucune alerte pour ce filtre.</p>}
      {filtered?.map((a) => (
        <blockquote key={a.id}>
          <div className="ops-doc-actions">
            <strong>{a.type}</strong>
            <span className="ops-tag warning">{a.severity === "high" ? "Élevée" : "Modérée"}</span>
          </div>
          <p>{a.evidence}</p>
          {a.documentId && (
            <Link href={`/gestion/documents/${a.documentId}`}>Ouvrir la facture</Link>
          )}
          {a.productId && <p>Produit : {a.productId}</p>}
          <label>
            Statut
            <select
              aria-label={`Statut ${a.id}`}
              disabled={!canWrite || review.isPending}
              value={a.status}
              onChange={(e) =>
                review.mutate({ id: a.id, status: e.target.value as keyof typeof statuses })
              }
            >
              {Object.entries(statuses).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
        </blockquote>
      ))}
    </section>
  );
}
