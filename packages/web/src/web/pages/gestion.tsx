import { PrivateChat } from "./gestion-chat";
import { PrivacyLink } from "../components/privacy";
import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  ArrowUpRight,
  LayoutDashboard,
  Package,
  FileText,
  ChartNoAxesCombined,
  ShieldAlert,
  ClipboardCheck,
  History,
  Settings,
  MessageSquare,
  Menu,
  X,
  ArrowLeft,
} from "lucide-react";
import {
  useGestionOverview,
  useInventory,
  useProduct,
  useAudit,
  useCurrency,
} from "../queries/gestion";
import { Button } from "../components/ui/button";
import { Documents, DocumentDetail, DocumentaryAssistant } from "./gestion-documents";
import { Forecasts, Anomalies } from "./gestion-analysis";
import { Proposals, ReorderAssistant } from "./gestion-reorder";
import "../gestion.css";

const navigation = [
  ["", "Vue d’ensemble", LayoutDashboard],
  ["/produits", "Produits & stocks", Package],
  ["/documents", "Documents", FileText],
  ["/assistant", "Assistant", MessageSquare],
  ["/previsions", "Prévisions", ChartNoAxesCombined],
  ["/anomalies", "Anomalies", ShieldAlert],
  ["/propositions", "Réapprovisionnement", ClipboardCheck],
  ["/audit", "Journal d’audit", History],
  ["/parametres", "Intégrations", Settings],
] as const;
function Failure({ error }: { error: unknown }) {
  return (
    <div className="ops-state" role="alert">
      <h2>Impossible de charger ces données</h2>
      <p>{error instanceof Error ? error.message : "Réessayez ou vérifiez vos autorisations."}</p>
      <Link href="/connexion">Changer de compte</Link>
    </div>
  );
}
function ProductDetail({ id, close }: { id: string; close: () => void }) {
  const query = useProduct(id);
  return (
    <section className="ops-detail" aria-label="Détail du produit">
      <Button variant="outline" onClick={close}>
        <X size={16} /> Fermer
      </Button>
      {query.isPending ? (
        <output>Chargement…</output>
      ) : query.error ? (
        <Failure error={query.error} />
      ) : (
        <>
          <h2>{query.data.product.name}</h2>
          <p>Source : base de données synthétique · {query.data.product.sku}</p>
          <h3>Mouvements de stock</h3>
          {query.data.movements.map((m) => (
            <p key={m.id}>
              {m.date} · +{m.quantity} unités — {m.reason}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
function Products() {
  const query = useInventory();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState("");
  if (query.isPending) return <output>Chargement de l’inventaire…</output>;
  if (query.error) return <Failure error={query.error} />;
  const items = query.data.filter((p) =>
    `${p.name} ${p.sku} ${p.supplier}`.toLocaleLowerCase().includes(search.toLocaleLowerCase()),
  );
  return (
    <>
      <div className="ops-toolbar">
        <label>
          Rechercher un produit
          <input
            aria-label="Rechercher un produit"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, référence ou fournisseur"
          />
        </label>
        <span>{items.length} produits · source SQL</span>
      </div>
      {selected && <ProductDetail id={selected} close={() => setSelected("")} />}
      <div className="ops-table-wrap">
        <table>
          <thead>
            <tr>
              <th>Produit</th>
              <th>Stock</th>
              <th>Seuil</th>
              <th>État</th>
              <th>Fournisseur / délai</th>
              <th>Prix unitaire</th>
            </tr>
          </thead>
          <tbody>
            {items.map((p) => (
              <tr key={p.id}>
                <td>
                  <button className="ops-product-link" onClick={() => setSelected(p.id)}>
                    {p.name}
                  </button>
                  <small>
                    {p.sku} · {p.category}
                  </small>
                </td>
                <td>
                  <strong>{p.stock}</strong> u.
                </td>
                <td>{p.reorderPoint} u.</td>
                <td>
                  <span className={p.stock <= p.reorderPoint ? "ops-tag warning" : "ops-tag"}>
                    {p.stock <= p.reorderPoint ? "Sous le seuil" : "Au-dessus du seuil"}
                  </span>
                </td>
                <td>
                  {p.supplier}
                  <small>{p.leadDays} jours indicatifs</small>
                </td>
                <td>
                  {p.unitPrice} {p.currency}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!items.length && (
          <p className="ops-state">Aucun produit ne correspond à votre recherche.</p>
        )}
      </div>
      <p className="ops-note">
        Un stock au seuil ou en dessous n’est pas une prévision de rupture. Voir les{" "}
        <Link href="/gestion/previsions">prévisions à 14 jours</Link>.
      </p>
    </>
  );
}
function Audit() {
  const query = useAudit();
  if (query.isPending) return <output>Chargement du journal…</output>;
  if (query.error) return <Failure error={query.error} />;
  return (
    <div className="ops-table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date</th>
            <th>Action</th>
            <th>Acteur</th>
            <th>Détails</th>
          </tr>
        </thead>
        <tbody>
          {query.data.map((a) => (
            <tr key={a.id}>
              <td>{a.createdAt}</td>
              <td>{a.action}</td>
              <td>{a.userId}</td>
              <td>{a.details}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {!query.data.length && <p>Aucune action enregistrée.</p>}
    </div>
  );
}
function SettingsPage({ role, currency }: { role: string; currency: string }) {
  const change = useCurrency();
  return (
    <div className="ops-panel">
      <h2>Mode autonome, sans clé payante</h2>
      <p>
        Base SQL et calculs disponibles. Génération LLM avancée désactivée. Aucun service de
        paiement, achat ou email métier n’est connecté.
      </p>
      <label>
        Devise de préférence
        <select
          aria-label="Devise"
          value={currency}
          disabled={role !== "admin" || change.isPending}
          onChange={(e) => change.mutate({ currency: e.target.value as "XAF" | "EUR" | "USD" })}
        >
          <option>XAF</option>
          <option>EUR</option>
          <option>USD</option>
        </select>
      </label>
      <p>
        Préférence uniquement : les prix conservent leur devise d’origine. Aucun taux de change
        fictif.
      </p>
      {change.error && <Failure error={change.error} />}
      {change.isSuccess && <output>Préférence enregistrée et journalisée.</output>}
      <h3>Fonctions disponibles</h3>
      <p>
        Import, recherche documentaire, prévisions et anomalies disponibles. Réapprovisionnement
        avec approbation explicite disponible.
      </p>
    </div>
  );
}
export default function Gestion() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    close.current?.focus();
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") { setOpen(false); menu.current?.focus(); }
    }
    document.addEventListener("keydown", escape);
    return () => document.removeEventListener("keydown", escape);
  }, [open]);
  function closeMenu() { setOpen(false); menu.current?.focus(); }
  const query = useGestionOverview();
  const suffix = location.replace(/^\/gestion/, "");
  const documentId = suffix.match(/^\/documents\/([a-z0-9-]+)$/i)?.[1];
  const proposalId = suffix.match(/^\/propositions\/([a-z0-9-]+)$/i)?.[1];
  const title =
    navigation.find((n) => n[0] === suffix)?.[1] ??
    (documentId
      ? "Détail du document"
      : proposalId
        ? "Détail de la proposition"
        : "Vue d’ensemble");
  return (
    <div className="ops-shell">
      {open && <button type="button" tabIndex={-1} className="ops-nav-overlay" aria-label="Fermer le menu Gestion" onClick={closeMenu} />}
      <aside id="gestion-navigation" className={open ? "ops-sidebar open" : "ops-sidebar"}>
        <button type="button" ref={close} className="ops-sidebar-close" aria-label="Fermer la navigation" onClick={closeMenu}><X size={20} /></button>
        <Link href="/gestion" className="ops-brand">
          <img src="/images/claritylab/monogram.svg" width="40" height="40" alt="" />
          <div>OpsPilot<span>GESTION</span></div>
        </Link>
        <p className="ops-workspace">ESPACE ENTREPRISE</p>
        <nav aria-label="Navigation Gestion">
          {navigation.map(([path, label, Icon]) => (
            <Link
              key={path}
              href={`/gestion${path}`}
              aria-current={suffix === path ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon size={18} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="ops-sidebar-bottom">
          <span className="ops-demo">DÉMO SYNTHÉTIQUE</span>
          <p>
            Aucune commande réelle.
            <br />
            Aucune donnée client.
          </p>
          <Link href="/dashboard">
            <ArrowLeft size={16} /> Retour à ClarityLab
          </Link>
          <PrivacyLink />
        </div>
      </aside>
      <main className="ops-main">
        <header className="ops-top">
          <Button
            variant="outline"
            className="ops-menu"
            ref={menu}
            aria-label={open ? "Fermer la navigation" : "Ouvrir la navigation"}
            aria-expanded={open}
            aria-controls="gestion-navigation"
            onClick={() => setOpen(!open)}
          >
            <Menu size={18} />
          </Button>
          <span>
            ClarityLab <b>/</b> Gestion
          </span>
          <span className="ops-tag">Données synthétiques</span>
        </header>
        <div className="ops-content">
          <div className="ops-heading">
            <div>
              <p className="ops-eyebrow">OPÉRATIONS / DOCUMENTS & STOCKS</p>
              <h1>{title}</h1>
              <p>{query.data?.company?.name ?? "Votre espace de travail opérationnel"}</p>
            </div>
            {query.data && (
              <span className="ops-role">
                Rôle :{" "}
                {query.data.role === "admin"
                  ? "administrateur"
                  : query.data.role === "analyst"
                    ? "analyste"
                    : "lecteur"}
              </span>
            )}
          </div>
          {query.isPending ? (
            <div className="ops-state" aria-live="polite">
              Chargement des données de votre entreprise…
            </div>
          ) : query.error ? (
            <Failure error={query.error} />
          ) : documentId ? (
            <DocumentDetail id={documentId} canWrite={query.data.role !== "reader"} />
          ) : suffix === "/documents" ? (
            <Documents canWrite={query.data.role !== "reader"} />
          ) : suffix === "/assistant" ? (
            <>
              <PrivateChat />
              <details className="ops-panel"><summary>Recherche documentaire avancée</summary><DocumentaryAssistant /></details>
              <ReorderAssistant canWrite={query.data.role !== "reader"} />
            </>
          ) : suffix === "/propositions" || proposalId ? (
            <Proposals id={proposalId} role={query.data.role} />
          ) : suffix === "/previsions" ? (
            <Forecasts />
          ) : suffix === "/anomalies" ? (
            <Anomalies canWrite={query.data.role !== "reader"} />
          ) : suffix === "/produits" ? (
            <Products />
          ) : suffix === "/audit" ? (
            <Audit />
          ) : suffix === "/parametres" ? (
            <><SettingsPage role={query.data.role} currency={query.data.company.currency} /><section className="ops-panel"><h2>Client tiers</h2><p>Créez une clé dédiée au stock ou aux prévisions, sans accès aux écritures.</p><Link href="/integrations">Gérer mes clés API</Link></section></>
          ) : suffix !== "" ? (
            <section className="ops-panel">
              <h2>Page introuvable</h2>
              <Link href="/gestion">Retour à la vue d’ensemble</Link>
            </section>
          ) : (
            <>
              <div className="ops-metrics">
                {[
                  ["Produits référencés", query.data.productCount, "Catalogue de cette entreprise"],
                  [
                    "Unités en stock",
                    query.data.stockUnits.toLocaleString("fr-FR"),
                    "Solde synthétique au 01/11/2026",
                  ],
                  ["Sous le seuil", query.data.belowThreshold, "Stock ≤ seuil configuré"],
                ].map(([label, value, note]) => (
                  <article key={label}>
                    <p>{label}</p>
                    <strong>{value}</strong>
                    <small>{note}</small>
                  </article>
                ))}
              </div>
              <section className="ops-chart-panel">
                <div>
                  <p className="ops-eyebrow">HISTORIQUE / SOURCE SQL</p>
                  <h2>Une vue claire de vos ventes</h2>
                  <p>
                    {query.data.period.start} → {query.data.period.end} ·{" "}
                    {query.data.period.rows.toLocaleString("fr-FR")} lignes quotidiennes
                  </p>
                </div>
                <figure
                  className="ops-bars"
                  aria-label={`Ventes mensuelles en unités : ${query.data.series.map((s) => `${s.month}: ${s.quantity}`).join(", ")}`}
                >
                  {query.data.series.map((s, i) => (
                    <div key={s.month} className="ops-bar-column">
                      <span>{s.quantity.toLocaleString("fr-FR")}</span>
                      <div
                        title={`${s.month} : ${s.quantity} unités`}
                        style={{
                          height: `${Math.max(4, (s.quantity / Math.max(...query.data.series.map((x) => x.quantity))) * 150)}px`,
                        }}
                      />
                      <small>{i % 3 === 0 ? s.month.slice(2) : ""}</small>
                    </div>
                  ))}
                </figure>
                <p className="ops-note">
                  Historique synthétique avec saisonnalité. Ce graphique n’est pas une prévision.
                </p>
              </section>
              <section className="ops-next">
                <div>
                  <h2>Le bon point de départ : l’inventaire.</h2>
                  <p>Vérifiez stocks, seuils et délais fournisseurs avant toute recommandation.</p>
                </div>
                <Link href="/gestion/produits">
                  Ouvrir les produits <ArrowUpRight size={18} />
                </Link>
              </section>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
