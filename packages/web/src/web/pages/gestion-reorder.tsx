import { useState } from "react";
import { Link } from "wouter";
import { Button } from "../components/ui/button";
import { useInventory } from "../queries/gestion";
import {
  useApproveProposal,
  useEditProposal,
  useProposals,
  useReorderDraft,
} from "../queries/gestion-reorder";
type Listing = NonNullable<ReturnType<typeof useProposals>["data"]>;
type Proposal = Listing["proposals"][number];
type Line = Proposal["snapshot"]["lines"][number];
export function ReorderAssistant({ canWrite }: { canWrite: boolean }) {
  const inventory = useInventory(),
    draft = useReorderDraft();
  const [command, setCommand] = useState(
      "Analyse les stocks et prépare un réapprovisionnement à 14 jours.",
    ),
    [id, setId] = useState("");
  return (
    <section className="ops-panel ops-gap">
      <span className="ops-tag">ORCHESTRATION DÉTERMINISTE</span>
      <h2>Préparer un réapprovisionnement</h2>
      <p>
        Le scénario « stocks / rupture / réapprovisionnement » lance le calcul du besoin ; seuls le
        périmètre choisi et l’horizon fixe de 14 jours sont pris en compte. Pas d’interprétation
        libre ni de commande automatique.
      </p>
      {canWrite ? (
        <form
          className="ops-doc-form"
          onSubmit={(e) => {
            e.preventDefault();
            draft.mutate({ command, productId: id || undefined });
          }}
        >
          <label>
            Demande de réapprovisionnement
            <input
              aria-label="Demande de réapprovisionnement"
              required
              minLength={3}
              maxLength={500}
              value={command}
              onChange={(e) => setCommand(e.target.value)}
            />
          </label>
          <label>
            Périmètre
            <select aria-label="Périmètre" value={id} onChange={(e) => setId(e.target.value)}>
              <option value="">Tous les produits</option>
              {inventory.data?.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.sku} · {p.name}
                </option>
              ))}
            </select>
          </label>
          <Button disabled={draft.isPending || inventory.isPending || !!inventory.error}>
            {draft.isPending ? "Calcul en cours…" : "Calculer et créer un brouillon"}
          </Button>
        </form>
      ) : (
        <p>Accès lecteur : création de brouillons indisponible.</p>
      )}
      {inventory.error && <p role="alert">{inventory.error.message}</p>}
      {draft.error && <p role="alert">{draft.error.message}</p>}
      {draft.data && (
        <output>
          {draft.data.message}{" "}
          {draft.data.id && (
            <Link href={`/gestion/propositions/${draft.data.id}`}>
              Vérifier le brouillon ({draft.data.count} produits)
            </Link>
          )}
        </output>
      )}
    </section>
  );
}
function LineEditor({
  line,
  proposal,
  suppliers,
}: {
  line: Line;
  proposal: Proposal;
  suppliers: Listing["suppliers"];
}) {
  const save = useEditProposal();
  const [qty, setQty] = useState(line.quantity),
    [supplier, setSupplier] = useState(line.supplierId),
    [price, setPrice] = useState(line.unitPrice ?? "");
  return (
    <form
      className="ops-doc-form"
      onSubmit={(e) => {
        e.preventDefault();
        save.mutate({
          id: proposal.id,
          version: proposal.version,
          productId: line.productId,
          quantity: qty,
          supplierId: supplier,
          unitPrice: price || null,
        });
      }}
    >
      <div className="ops-fields">
        <label>
          Quantité proposée
          <input
            aria-label={`Quantité ${line.sku}`}
            type="number"
            min={1}
            max={100000}
            required
            value={qty}
            onChange={(e) => setQty(Number(e.target.value))}
          />
        </label>
        <label>
          Fournisseur
          <select
            aria-label={`Fournisseur ${line.sku}`}
            value={supplier}
            onChange={(e) => {
              setSupplier(e.target.value);
              setPrice("");
            }}
          >
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · min. {s.minimumUnits}
              </option>
            ))}
          </select>
        </label>
        <label>
          Prix indicatif ({line.currency})
          <input
            aria-label={`Prix ${line.sku}`}
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            placeholder="Non disponible"
          />
        </label>
      </div>
      <Button variant="outline" disabled={save.isPending}>
        Enregistrer une nouvelle version
      </Button>
      {save.error && <p role="alert">{save.error.message}</p>}
    </form>
  );
}
function ProposalCard({
  proposal: p,
  role,
  suppliers,
}: {
  proposal: Proposal;
  role: string;
  suppliers: Listing["suppliers"];
}) {
  const approve = useApproveProposal(),
    [confirm, setConfirm] = useState(false);
  return (
    <section className="ops-panel ops-gap">
      <div className="ops-doc-actions">
        <span className="ops-tag">
          {p.status === "approved" ? "APPROUVÉE · COMMANDE DÉMO" : "BROUILLON · AUCUNE COMMANDE"}
        </span>
        <strong>Version {p.version}</strong>
      </div>
      <h2>Proposition du {p.createdAt.slice(0, 10)}</h2>
      <p>
        Prévisions : {p.snapshot.modelVersion} · {p.snapshot.periodStart} → {p.snapshot.periodEnd}.
      </p>
      <ul>
        {p.snapshot.assumptions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      {p.snapshot.lines.map((l) => (
        <blockquote key={l.productId}>
          <h3>
            {l.sku} · {l.name}
          </h3>
          <p>
            Base SQL : stock {l.stock} u. · prévision 14 j : {l.demand14.toFixed(2)} u. · besoin net
            : {l.netNeed} u.
          </p>
          <p>
            <strong>
              {l.quantity} u. · {l.supplier}
            </strong>{" "}
            · délai {l.leadDays} j · minimum {l.minimumUnits} u. · prix unitaire{" "}
            {l.unitPrice === null ? "non disponible" : `${l.unitPrice} ${l.currency}`} · sous-total{" "}
            {l.subtotal === null ? "non disponible" : `${l.subtotal} ${l.currency}`}.
          </p>
          <p>Conditions fournisseur (SQL) : {l.terms}</p>
          {l.beforeDelivery && (
            <p>Risque : la demande prévue dépasse le stock avant la livraison indicative.</p>
          )}
          {l.edited && <p>Ligne modifiée manuellement ; risque pendant le délai non recalculé.</p>}
          {l.sources.length ? (
            l.sources.map((s, i) => (
              <p key={i}>
                <Link href={`/gestion/documents/${s.documentId}`}>
                  {s.name}
                  {s.page ? ` · p. ${s.page}` : ""}
                </Link>{" "}
                — « {s.excerpt} »
              </p>
            ))
          ) : (
            <p>Aucun passage contractuel associé ; vérifiez les conditions enregistrées.</p>
          )}
          {p.status === "draft" && role !== "reader" && (
            <details>
              <summary>Modifier quantité, fournisseur ou prix</summary>
              <LineEditor line={l} proposal={p} suppliers={suppliers} />
            </details>
          )}
        </blockquote>
      ))}
      {p.order ? (
        <p>
          <strong>Commande de démonstration :</strong> {p.order.id} · version {p.order.version}.
          Aucun achat, paiement ou email n’a été émis.
        </p>
      ) : p.status === "draft" && role === "admin" ? (
        <form
          className="ops-doc-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm) approve.mutate({ id: p.id, version: p.version, confirm: true });
          }}
        >
          <label className="ops-check">
            <input
              type="checkbox"
              aria-label="Valider cette version"
              checked={confirm}
              onChange={(e) => setConfirm(e.target.checked)}
            />{" "}
            J’approuve explicitement les lignes affichées, version {p.version}, pour une commande de
            démonstration.
          </label>
          <Button disabled={!confirm || approve.isPending}>
            Approuver la version {p.version} (démo)
          </Button>
          {approve.error && <p role="alert">{approve.error.message}</p>}
        </form>
      ) : (
        p.status === "draft" && <p>Approbation réservée à un administrateur.</p>
      )}
    </section>
  );
}
export function Proposals({ id, role }: { id?: string; role: string }) {
  const query = useProposals(),
    list = query.data,
    selected = id && list?.proposals.find((p) => p.id === id);
  return (
    <>
      {id && <Link href="/gestion/propositions">← Toutes les propositions</Link>}
      {query.isPending && <output>Chargement des propositions…</output>}
      {query.error && <p role="alert">{query.error.message}</p>}
      {list &&
        (id ? (
          selected ? (
            <ProposalCard
              key={`${selected.id}:${selected.version}`}
              proposal={selected}
              role={role}
              suppliers={list.suppliers}
            />
          ) : (
            <p>Proposition introuvable.</p>
          )
        ) : (
          <section className="ops-panel">
            <h2>Propositions et commandes démo</h2>
            <p>
              Seules les versions explicitement approuvées apparaissent comme commandes. Les
              versions approuvées sont immuables.
            </p>
            {!list.proposals.length && <p>Aucun brouillon pour cette entreprise.</p>}
            <ul className="ops-doc-list">
              {list.proposals.map((p) => (
                <li key={p.id}>
                  <Link href={`/gestion/propositions/${p.id}`}>
                    {p.createdAt.slice(0, 16).replace("T", " ")} · {p.snapshot.lines.length}{" "}
                    produits · v{p.version}
                  </Link>
                  <span className={p.order ? "ops-tag" : "ops-tag warning"}>
                    {p.order ? "Commande démo" : "Brouillon"}
                  </span>
                </li>
              ))}
            </ul>
            <Link href="/gestion/assistant">Préparer une proposition</Link>
          </section>
        ))}
    </>
  );
}
