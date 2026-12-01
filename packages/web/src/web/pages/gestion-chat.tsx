import { useState } from "react";
import { Link } from "wouter";
import { Send, ShieldCheck } from "lucide-react";
import { Button } from "../components/ui/button";
import { usePrivateChat } from "../queries/integrations";
import { useInventory } from "../queries/gestion";

type Answer = NonNullable<ReturnType<typeof usePrivateChat>["data"]>;
export function PrivateChat() {
  const ask = usePrivateChat();
  const inventory = useInventory();
  const [question, setQuestion] = useState("");
  const [productId, setProduct] = useState("");
  const [allow, setAllow] = useState(false);
  const [turns, setTurns] = useState<{ question: string; reply: Answer }[]>([]);
  return <section className="ops-panel cl-chat" aria-labelledby="private-chat-title">
    <div className="cl-chat-heading"><img src="/images/claritylab/opspilot.webp" width="52" height="52" alt="" /><div><p className="cl-kicker">DOCUMENTS ET STOCKS · LECTURE SEULE</p><h2 id="private-chat-title">Assistant privé OpsPilot</h2></div></div>
    <p>Posez une question sur vos documents et votre stock. Chaque question est traitée séparément : aucune commande ni autre action n’est déclenchée.</p>
    {!turns.length && <div className="cl-trust-actions">{["Quel est le niveau de stock global ?", "Quels délais figurent dans les contrats ?"].map((suggestion) => <Button type="button" size="sm" variant="outline" key={suggestion} onClick={() => setQuestion(suggestion)}>{suggestion}</Button>)}</div>}
    <div aria-live="polite" className="cl-chat-thread">{turns.map(({ question: asked, reply }, i) => <article key={i} className="cl-chat-turn"><p className="cl-chat-question">{asked}</p><div className="cl-chat-answer"><small>{reply.mode === "generated" ? "SYNTHÈSE IA · À VÉRIFIER" : "RECHERCHE INTERNE · SANS SYNTHÈSE IA"}</small><p>{reply.answer}</p>{reply.sources.length > 0 && <details><summary>{reply.sources.length} source{reply.sources.length > 1 ? "s" : ""}</summary><ol>{reply.sources.map((s) => <li key={s.id}><Link href={s.url}>{s.title}{s.page ? ` · p. ${s.page}` : ""}</Link><p>{s.excerpt}</p></li>)}</ol></details>}</div></article>)}</div>
    <form className="cl-chat-form" onSubmit={(e) => { e.preventDefault(); const value = question.trim(); ask.mutate({ question: value, productId: productId || undefined, allowGeneration: allow }, { onSuccess: (reply) => { setTurns((t) => [...t.slice(-9), { question: value, reply }]); setQuestion(""); } }); }}>
      <label className="cl-trust-field">Référence stock (facultatif)<select value={productId} onChange={(e) => setProduct(e.target.value)}><option value="">Détection automatique</option>{inventory.data?.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.sku}</option>)}</select></label>
      <label className="cl-trust-field">Votre question<textarea aria-label="Votre question" rows={3} maxLength={500} minLength={4} required value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
      <label className="cl-trust-check"><input aria-label="Autoriser la synthèse IA" type="checkbox" checked={allow} onChange={(e) => setAllow(e.target.checked)} /> Autoriser la synthèse IA : transmettre la question et les extraits pertinents au service de génération Runable.</label>
      <div className="cl-trust-actions"><Button disabled={ask.isPending || question.trim().length < 4}><Send size={16} />{ask.isPending ? "Recherche en cours…" : "Poser la question"}</Button>{turns.length > 0 && <Button type="button" variant="ghost" disabled={ask.isPending} onClick={() => { setTurns([]); ask.reset(); }}>Effacer le fil</Button>}</div>
      {ask.error && <p role="alert">{ask.error.message}</p>}
    </form>
    <p className="cl-chat-note"><ShieldCheck size={16} /> Le fil est temporaire. Les documents importés restent dans Gestion.</p>
  </section>;
}
