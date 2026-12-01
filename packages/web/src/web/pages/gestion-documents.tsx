import { useState } from "react";
import { Link } from "wouter";
import { Button } from "../components/ui/button";
import {
  useDocuments,
  useDocument,
  useOriginal,
  useImportDocument,
  useCorrectDocument,
  useDocumentSearch,
} from "../queries/gestion-documents";
import type { Invoice } from "../../api/services/gestion-document-core";

const statuses: Record<string, string> = {
  indexed: "Indexé",
  extracted: "Extrait",
  review: "À vérifier",
  corrected: "Corrigé",
  processing: "En traitement",
  error: "Erreur",
};
const ErrorText = ({ error }: { error: Error | null }) =>
  error ? <p role="alert">{error.message}</p> : null;
export function Documents({ canWrite }: { canWrite: boolean }) {
  const list = useDocuments(),
    upload = useImportDocument();
  const [file, setFile] = useState<File>();
  const [confirmed, confirm] = useState(false);
  return (
    <>
      <section className="ops-panel">
        <h2>Importer un document synthétique</h2>
        <p>
          CSV UTF-8, PDF, PNG ou JPEG · 240 Ko max. Comptes partagés : aucun fichier réel ou
          confidentiel.
        </p>
        {canWrite ? (
          <form
            className="ops-doc-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (file && confirmed) upload.mutate(file);
            }}
          >
            <label>
              Fichier
              <input
                aria-label="Fichier"
                type="file"
                accept=".csv,.pdf,.png,.jpg,.jpeg"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
            </label>
            <label className="ops-check">
              <input
                type="checkbox"
                aria-label="Document synthétique"
                checked={confirmed}
                onChange={(e) => confirm(e.target.checked)}
              />{" "}
              Ce document ne contient que des données fictives.
            </label>
            <Button disabled={!file || !confirmed || upload.isPending}>
              {upload.isPending ? "Traitement…" : "Importer et traiter"}
            </Button>
            <ErrorText error={upload.error} />
            {upload.data && (
              <p>
                <Link href={`/gestion/documents/${upload.data.id}`}>
                  Voir le résultat : {statuses[upload.data.status] ?? upload.data.status}
                </Link>
              </p>
            )}
          </form>
        ) : (
          <p>Accès lecteur : import et correction indisponibles.</p>
        )}
        <details>
          <summary>Format CSV avec extraction automatique de facture</summary>
          <p>
            Une facture par fichier, une ligne par article. Le total déclaré est répété. Taxes en
            montant par ligne.
          </p>
          <code>
            numero,fournisseur,date,devise,article,quantite,prix_unitaire,taxe_ligne,total
          </code>
        </details>
        <details>
          <summary>Gabarit PDF texte avec extraction de facture</summary>
          <p>
            Une étiquette par ligne : FACTURE:, FOURNISSEUR:, DATE: (AAAA-MM-JJ), DEVISE: et TOTAL:.
            Pour chaque article, une ligne « ARTICLE: Libellé | quantité | prix unitaire | taxe ».
            Les scans et autres formats restent à vérifier.
          </p>
        </details>
      </section>
      <section className="ops-panel ops-gap">
        <h2>Documents de l’entreprise</h2>
        <ErrorText error={list.error} />
        {list.isPending && <output>Chargement…</output>}
        {list.data?.length === 0 && <p>Aucun document.</p>}
        <ul className="ops-doc-list">
          {list.data?.map((d) => (
            <li key={d.id}>
              <Link href={`/gestion/documents/${d.id}`}>{d.name}</Link>
              <span className="ops-tag">{statuses[d.status] ?? d.status}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
const emptyInvoice: Invoice = {
  number: "",
  supplier: "",
  date: "",
  currency: "XAF",
  total: "",
  lines: [{ label: "", quantity: 1, unitPrice: "", tax: "0" }],
};
function Correction({ id, version, seed }: { id: string; version: number; seed: Invoice | null }) {
  const [draft, setDraft] = useState(seed ?? emptyInvoice);
  const save = useCorrectDocument();
  return (
    <form
      className="ops-doc-form"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({ id, version, invoice: draft });
      }}
    >
      <div className="ops-fields">
        {(
          [
            ["number", "Numéro"],
            ["supplier", "Fournisseur"],
            ["date", "Date"],
            ["total", "Total déclaré"],
          ] as const
        ).map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              aria-label={label}
              type={key === "date" ? "date" : "text"}
              required
              value={draft[key]}
              onChange={(e) => setDraft({ ...draft, [key]: e.target.value })}
            />
          </label>
        ))}
        <label>
          Devise
          <select
            aria-label="Devise de facture"
            value={draft.currency}
            onChange={(e) =>
              setDraft({ ...draft, currency: e.target.value as Invoice["currency"] })
            }
          >
            <option>XAF</option>
            <option>EUR</option>
            <option>USD</option>
          </select>
        </label>
      </div>
      {draft.lines.map((line, i) => (
        <fieldset key={i}>
          <legend>Ligne {i + 1}</legend>
          <div className="ops-fields">
            {(
              [
                ["label", "Article"],
                ["quantity", "Quantité"],
                ["unitPrice", "Prix unitaire"],
                ["tax", "Taxe de la ligne"],
              ] as const
            ).map(([key, label]) => (
              <label key={key}>
                {label}
                <input
                  aria-label={`${label} · ligne ${i + 1}`}
                  required
                  type={key === "quantity" ? "number" : "text"}
                  min={key === "quantity" ? 1 : undefined}
                  value={line[key]}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      lines: draft.lines.map((l, j) =>
                        j === i
                          ? {
                              ...l,
                              [key]: key === "quantity" ? Number(e.target.value) : e.target.value,
                            }
                          : l,
                      ),
                    })
                  }
                />
              </label>
            ))}
          </div>
          {draft.lines.length > 1 && (
            <Button
              type="button"
              variant="outline"
              onClick={() => setDraft({ ...draft, lines: draft.lines.filter((_, j) => i !== j) })}
            >
              Retirer cette ligne
            </Button>
          )}
        </fieldset>
      ))}
      <div className="ops-doc-actions">
        <Button
          type="button"
          variant="outline"
          disabled={draft.lines.length >= 50}
          onClick={() =>
            setDraft({ ...draft, lines: [...draft.lines, { ...emptyInvoice.lines[0]! }] })
          }
        >
          Ajouter une ligne
        </Button>
        <Button disabled={save.isPending}>Enregistrer la correction</Button>
      </div>
      <ErrorText error={save.error} />
    </form>
  );
}
export function DocumentDetail({ id, canWrite }: { id: string; canWrite: boolean }) {
  const query = useDocument(id),
    original = useOriginal();
  const [edit, setEdit] = useState(false);
  const download = () =>
    original.mutate(
      { id },
      {
        onSuccess: (f) => {
          const url = URL.createObjectURL(
            new Blob([Uint8Array.from(atob(f.bytes), (ch) => ch.charCodeAt(0))], {
              type: "application/octet-stream",
            }),
          );
          const a = document.createElement("a");
          a.href = url;
          a.download = f.name;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        },
      },
    );
  const d = query.data;
  return (
    <>
      <Link href="/gestion/documents">← Tous les documents</Link>
      <ErrorText error={query.error} />
      {query.isPending && <output>Chargement…</output>}
      {d && (
        <>
          <section className="ops-panel ops-gap">
            <div className="ops-doc-actions">
              <span className="ops-tag">{statuses[d.status]}</span>
              <span>Version {d.version}</span>
            </div>
            <h2>{d.name}</h2>
            <p>{d.message}</p>
            <div className="ops-doc-actions">
              <Button
                type="button"
                variant="outline"
                disabled={original.isPending}
                onClick={download}
              >
                Télécharger l’original
              </Button>
              {canWrite && d.status !== "processing" && (
                <Button variant="outline" onClick={() => setEdit(!edit)}>
                  {edit ? "Masquer la correction" : "Saisir / corriger la facture"}
                </Button>
              )}
            </div>
            <ErrorText error={original.error} />
            {d.invoice && (
              <>
                <h3>
                  Facture {d.invoice.number} · {d.invoice.supplier}
                </h3>
                <p>
                  {d.invoice.date} · {d.invoice.currency}
                </p>
                <div className="ops-table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Article</th>
                        <th>Quantité</th>
                        <th>Prix unitaire</th>
                        <th>Taxe de ligne</th>
                      </tr>
                    </thead>
                    <tbody>
                      {d.invoice.lines.map((l, i) => (
                        <tr key={i}>
                          <td>{l.label}</td>
                          <td>{l.quantity}</td>
                          <td>{l.unitPrice}</td>
                          <td>{l.tax}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p>
                  Total déclaré : {d.invoice.total} · Total recalculé : {d.check?.calculated}{" "}
                  {d.invoice.currency}.
                </p>
                <span className={`ops-tag${d.check?.consistent ? "" : " warning"}`}>
                  {d.check?.consistent ? "Total cohérent" : "Total incohérent — à vérifier"}
                </span>
              </>
            )}
            {!d.invoice && (
              <p>
                Numéro, fournisseur, date, devise, articles, taxes et total : non vérifiés. Aucun
                score de confiance généré.
              </p>
            )}
            {edit && (
              <Correction key={`${id}/${d.version}`} id={id} version={d.version} seed={d.invoice} />
            )}
          </section>
          <section className="ops-panel ops-gap">
            <h2>Sources et provenance</h2>
            <p>
              SHA-256 de l’original : <code>{d.digest}</code>
            </p>
            {d.excerpts.length === 0 && <p>Aucun extrait indexé.</p>}
            {d.excerpts.map((x) => (
              <blockquote key={x.id} id={x.id}>
                <strong>{x.page ? `Page ${x.page}` : `Extrait ${x.ordinal + 1}`}</strong>
                <p>{x.excerpt}</p>
              </blockquote>
            ))}
            <details>
              <summary>Historique des versions ({d.history.length})</summary>
              {d.history.map((r) => (
                <details key={r.id}>
                  <summary>
                    v{r.version} · {r.actor} · {r.createdAt}
                  </summary>
                  <pre>{JSON.stringify(JSON.parse(r.invoice), null, 2)}</pre>
                </details>
              ))}
            </details>
          </section>
        </>
      )}
    </>
  );
}
export function DocumentaryAssistant() {
  const [value, setValue] = useState("");
  const search = useDocumentSearch();
  return (
    <section className="ops-panel">
      <span className="ops-tag">RECHERCHE LEXICALE · SANS LLM</span>
      <h2>Interroger les documents</h2>
      <p>
        Les résultats sont des citations, pas des réponses générées. Si plusieurs sources diffèrent,
        vérifiez les originaux ; les contradictions ne sont pas arbitrées automatiquement.
      </p>
      <form
        className="ops-doc-form"
        onSubmit={(e) => {
          e.preventDefault();
          search.mutate({ query: value });
        }}
      >
        <label>
          Question ou mots-clés
          <input
            aria-label="Question ou mots-clés"
            required
            minLength={3}
            maxLength={250}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Atlas délai"
          />
        </label>
        <Button disabled={search.isPending}>
          {search.isPending ? "Recherche…" : "Rechercher des sources"}
        </Button>
      </form>
      <ErrorText error={search.error} />
      {search.data?.abstained && (
        <p aria-live="polite">Information introuvable : aucun passage suffisamment pertinent.</p>
      )}
      {!!search.data?.conflicts?.length && (
        <aside aria-live="polite">
          <strong>Des valeurs différentes figurent dans les clauses retrouvées :</strong>
          <ul>
            {search.data.conflicts.map(({ supplier, term }) => (
              <li key={`${supplier}:${term}`}>
                {supplier} · {term}
              </li>
            ))}
          </ul>
          <p>Vérifiez les originaux. Aucune source n’est déclarée prioritaire.</p>
        </aside>
      )}
      {search.data?.sources.map((s, i) => (
        <blockquote key={s.id}>
          <Link href={`/gestion/documents/${s.documentId}#${s.id}`}>
            Source {i + 1} · {s.name}
            {s.page ? ` · Page ${s.page}` : ""}
          </Link>
          <p>{s.excerpt}</p>
        </blockquote>
      ))}
    </section>
  );
}
