import { PrivacyLink } from "../components/privacy";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import * as Dropdown from "@radix-ui/react-dropdown-menu";
import * as Dialog from "@radix-ui/react-dialog";
import {
  ArrowRight,
  ShieldCheck,
  Combine,
  Newspaper,
  Menu,
  X,
  ArrowUpRight,
  Eye,
  EyeOff,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { authClient, authStartup } from "../lib/auth";
const tools = [
  {
    name: "MailGuard",
    avatar: "mailguard",
    route: "/mailguard",
    icon: ShieldCheck,
    tag: "01 / EMAIL",
    text: "Vérifiez si un e-mail ressemble à du spam et voyez quels mots ont pesé dans le score.",
  },
  {
    name: "ClearMatch",
    avatar: "clearmatch",
    route: "/clearmatch",
    icon: Combine,
    tag: "02 / CONTACTS",
    text: "Comparez les doublons d’un CSV et choisissez les lignes à garder.",
  },
  {
    name: "Verity",
    avatar: "verity",
    route: "/fake-news",
    icon: Newspaper,
    tag: "03 / AFFIRMATIONS",
    text: "Examinez les signaux d’une affirmation en anglais, sans les confondre avec une preuve.",
  },
];
export function Brand() {
  return (
    <Link href="/" className="cl-brand">
      <img src="/images/claritylab/monogram.svg" width="40" height="40" alt="" />
      ClarityLab
    </Link>
  );
}
function Links() {
  const [location] = useLocation();
  return (
    <>
      <Link href="/dashboard" aria-current={location === "/dashboard" ? "page" : undefined}>
        Vue d’ensemble
      </Link>
      {tools.map((t) => (
        <Link key={t.route} href={t.route} aria-current={location === t.route ? "page" : undefined}>
          <t.icon size={17} />
          {t.name}
        </Link>
      ))}
    </>
  );
}
function Footer() {
  return (
    <footer className="cl-footer">
      <Brand />
      <span>Un espace pour voir plus clair.</span>
      <Link href="/confidentialite">Confidentialité & conditions</Link>
      <PrivacyLink />
    </footer>
  );
}
export function Dashboard() {
  return (
    <div className="cl-dashboard">
      <div className="cl-kicker">ESPACE PERSONNEL</div>
      <h1>Sur quoi travaillons-nous ?</h1>
      <p className="cl-muted">Choisissez un outil. Vos analyses restent sous votre contrôle.</p>
      <div className="cl-dashboard-grid">
        <Link href="/gestion" className="cl-dashboard-card">
          <img className="cl-tool-portrait" src="/images/claritylab/opspilot.webp" width="52" height="52" alt="" />
          <small>GESTION / DÉMO SYNTHÉTIQUE</small>
          <h2>OpsPilot AI</h2>
          <p>Produits, stocks et historique de ventes dans un espace entreprise isolé.</p>
          <span>
            Ouvrir Gestion <ArrowRight size={17} />
          </span>
        </Link>
        {tools.map((t) => (
          <Link href={t.route} className="cl-dashboard-card" key={t.name}>
            <img className="cl-tool-portrait" src={`/images/claritylab/${t.avatar}.webp`} width="52" height="52" alt="" />
            <small>{t.tag}</small>
            <h2>{t.name}</h2>
            <p>{t.text}</p>
            <span>
              {"Ouvrir l’atelier"} <ArrowRight size={17} />
            </span>
          </Link>
        ))}
      </div>
      <div className="cl-trust-actions"><Button variant="outline" asChild><Link href="/integrations">Clés API et intégrations <ArrowUpRight size={16} /></Link></Button></div>
      <div className="cl-alert">
        <ShieldCheck size={22} />
        <div>
          <strong>Un score n’est pas une certitude.</strong>
          <p>
            Vérifiez les résultats avant toute action. Les documents importés dans Gestion restent dans votre espace entreprise.
          </p>
        </div>
      </div>
    </div>
  );
}
export function Protected({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const { data, isPending, error } = authClient.useSession();
  const [, navigate] = useLocation();
  const qc = useQueryClient();
  useEffect(() => {
    if (!isPending && !data) navigate("/connexion");
  }, [isPending, data, navigate]);
  if (isPending) return <div className="cl-loading">Ouverture de votre espace…</div>;
  if (error)
    return (
      <div className="cl-loading">
        Session indisponible. <Link href="/connexion">Réessayer</Link>
      </div>
    );
  if (!data) return null;
  if (bare) return <>{children}</>;
  return (
    <div className="cl-workspace">
      <header className="cl-header">
        <Brand />
        <nav className="cl-desktop-nav">
          <Links />
        </nav>
        <Dialog.Root>
          <Dialog.Trigger asChild>
            <button className="cl-mobile-menu" aria-label="Ouvrir le menu">
              <Menu />
            </button>
          </Dialog.Trigger>
          <Dialog.Portal>
            <Dialog.Overlay className="cl-overlay" />
            <Dialog.Content className="cl-dialog">
              <Dialog.Title>Votre espace</Dialog.Title>
              <Dialog.Description>Navigation ClarityLab</Dialog.Description>
              <Dialog.Close className="cl-dialog-close" aria-label="Fermer">
                <X />
              </Dialog.Close>
              <Links />
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
        <Dropdown.Root>
          <Dropdown.Trigger className="cl-account">
            {data.user.name?.slice(0, 1).toUpperCase() || "C"}
            <span>Mon compte</span>
          </Dropdown.Trigger>
          <Dropdown.Portal>
            <Dropdown.Content className="cl-dropdown" align="end" sideOffset={12}>
              <Dropdown.Label>{data.user.email}</Dropdown.Label>
              <Dropdown.Separator />
              <Dropdown.Item asChild><Link href="/integrations">Clés API et intégrations</Link></Dropdown.Item>
              <Dropdown.Item
                onSelect={async () => {
                  await authClient.signOut();
                  sessionStorage.removeItem("clarity-session");
                  authClient.managedAuth.clearToken();
                  qc.clear();
                  navigate("/");
                }}
              >
                Se déconnecter
              </Dropdown.Item>
            </Dropdown.Content>
          </Dropdown.Portal>
        </Dropdown.Root>
      </header>
      <main className="cl-private-content">{children}</main>
      <Footer />
    </div>
  );
}
export function AuthPage({ mode }: { mode: "signin" | "signup" | "forgot" | "reset" }) {
  const [, navigate] = useLocation();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [show, setShow] = useState(false);
  const title = {
    signin: "Connexion",
    signup: "Créer un compte",
    forgot: "Réinitialiser votre mot de passe",
    reset: "Choisir un nouveau mot de passe",
  }[mode];
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") || "");
    const password = String(f.get("password") || "");
    try {
      if (mode === "signin") {
        const r = await authClient.signIn.email({ email, password });
        if (r.error) throw new Error(r.error.message);
        navigate(email.endsWith("@opspilot.example") ? "/gestion" : "/dashboard");
      }
      if (mode === "signup") {
        const r = await authClient.signUp.email({
          email,
          password,
          name: String(f.get("name")),
          callbackURL: `${window.location.origin}/dashboard`,
        });
        if (r.error) throw new Error(r.error.message);
        setMessage(
          "Consultez votre boîte mail et confirmez votre adresse pour accéder aux outils.",
        );
      }
      if (mode === "forgot") {
        const r = await authClient.requestPasswordReset({
          email,
          redirectTo: `${window.location.origin}/reinitialiser`,
        });
        if (r.error) throw new Error(r.error.message);
        setMessage(
          "Si un compte correspond à cette adresse, vous recevrez un lien de réinitialisation.",
        );
      }
      if (mode === "reset") {
        const token = new URLSearchParams(window.location.search).get("token") || "";
        const r = await authClient.resetPassword({
          newPassword: password,
          token,
        });
        if (r.error) throw new Error(r.error.message);
        setMessage("Mot de passe modifié. Vous pouvez vous connecter.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Opération indisponible. Réessayez.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="cl-auth">
      <div className="cl-auth-story">
        <Brand />
        <div>
          <div className="cl-kicker">ESPACE PRIVÉ</div>
          <h1>Les ateliers<br /><span>ClarityLab.</span></h1>
          <p>Courrier, contacts, affirmations et stocks. Retrouvez vos outils après connexion.</p>
        </div>
        <small>CLARITYLAB / VERSION PILOTE</small>
      </div>
      <main className="cl-auth-panel">
        <Link href="/" className="cl-back">
          ← Retour à l’accueil
        </Link>
        <div className="cl-auth-form">
          <div className="cl-kicker">{mode === "signup" ? "CRÉER UN COMPTE" : "VOTRE COMPTE"}</div>
          <h2>{title}</h2>
          {mode === "signin" && (
            <div className="cl-alert">
              <div>
                <strong>Démo OpsPilot AI — données synthétiques</strong>
                <p>
                  Compte : admin.a@opspilot.example
                  <br />
                  Mot de passe : OpsPilot-Demo-2026!
                  <br />
                  Entreprise B : admin.b@opspilot.example. Rôles supplémentaires : analyst.a ou
                  reader.a, même domaine et mot de passe.
                </p>
              </div>
            </div>
          )}
          <p className="cl-muted">
            {mode === "signup"
              ? "L’adresse email doit être confirmée avant votre première analyse."
              : "Accédez à votre espace de travail."}
          </p>
          {(mode === "signup" || mode === "signin") && (
            <>
              <Button
                variant="outline"
                className="cl-google"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setError("");
                  try {
                    await authStartup;
                    const r = await authClient.managedAuth.signIn({
                      provider: "google",
                    });
                    if (r.error) setError("Connexion Google indisponible. Réessayez.");
                    else navigate("/dashboard");
                  } catch {
                    setError("Connexion Google interrompue.");
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                Continuer avec Google
              </Button>
              <div className="cl-divider">ou avec votre email</div>
            </>
          )}
          <form onSubmit={submit}>
            {mode === "signup" && (
              <label>
                Votre nom
                <input
                  aria-label="Votre nom"
                  name="name"
                  autoComplete="name"
                  required
                  maxLength={100}
                  placeholder="Camille Martin"
                />
              </label>
            )}
            {mode !== "reset" && (
              <label>
                Adresse email
                <input
                  aria-label="Adresse email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="vous@exemple.com"
                />
              </label>
            )}
            {mode !== "forgot" && (
              <label>
                Mot de passe
                <div className="cl-password">
                  <input
                    aria-label="Mot de passe"
                    name="password"
                    type={show ? "text" : "password"}
                    autoComplete={mode === "signin" ? "current-password" : "new-password"}
                    minLength={mode === "signin" ? 1 : 12}
                    maxLength={128}
                    required
                    placeholder={
                      mode === "signin" ? "Votre mot de passe" : "Au moins 12 caractères"
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShow(!show)}
                    aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                  >
                    {show ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </label>
            )}
            {mode === "signup" && (
              <label className="cl-consent">
                <input aria-label="Accepter les conditions" type="checkbox" required />
                J’ai lu les{" "}
                <Link href="/confidentialite">conditions et informations de confidentialité</Link>.
              </label>
            )}
            {error && (
              <div className="cl-error" role="alert">
                {error}
              </div>
            )}
            {message && <output className="cl-success">{message}</output>}
            <Button type="submit" disabled={busy} className="cl-submit">
              {busy
                ? "Veuillez patienter…"
                : mode === "signin"
                  ? "Se connecter"
                  : mode === "signup"
                    ? "Créer mon compte"
                    : mode === "forgot"
                      ? "Envoyer le lien"
                      : "Enregistrer"}
              <ArrowRight size={17} />
            </Button>
          </form>
          {mode === "signin" && (
            <Link href="/mot-de-passe-oublie" className="cl-auth-link">
              Mot de passe oublié ?
            </Link>
          )}
          <p className="cl-auth-bottom">
            {mode === "signup" ? "Déjà un compte ? " : "Pas encore de compte ? "}
            <Link href={mode === "signup" ? "/connexion" : "/inscription"}>
              {mode === "signup" ? "Se connecter" : "Créer un compte"}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
export function Legal() {
  return (
    <div className="cl-public">
      <header className="cl-header">
        <Brand />
        <Link href="/">Retour</Link>
      </header>
      <main className="cl-legal">
        <h1>Confidentialité & conditions</h1>
        <p>Version pilote — le lancement commercial n’est pas autorisé à ce stade.</p>
        <h2>Compte et données</h2>
        <p>
          Nom, adresse email et sessions sont enregistrés pour gérer votre accès. Le mot de passe
          est stocké sous forme dérivée par Better Auth. Resend assure les emails transactionnels ;
          Google est proposé via le courtier Runable.
        </p>
        <p>
          Les emails, contacts et textes envoyés aux outils sont traités en mémoire, sans
          enregistrement applicatif. Les exports sont téléchargés localement. Le compte ne constitue
          pas une sauvegarde de vos analyses.
        </p>
        <h2>Gestion et assistant OpsPilot</h2>
        <p>Les documents importés, extraits, versions, données de stock et journaux d’opérations sont conservés dans la base Gestion de l’entreprise. Le fil de l’assistant n’est pas sauvegardé dans le compte. Si vous activez la synthèse IA, votre question et des extraits pertinents sont envoyés via la passerelle IA Runable. Sans ce choix, la recherche reste interne. Le journal de recherche ne contient pas la question en clair.</p>
        <h2>Clés API et Gmail</h2>
        <p>Les clés API expirent après 90 jours et peuvent être révoquées. Le serveur conserve leur empreinte, leur nom, leurs autorisations et leur état, pas le secret en clair. Pour OpsPilot, elles n’autorisent que la lecture du stock et des prévisions de l’entreprise liée.</p>
        <p>Gmail, lorsqu’il est configuré, nécessite un accord Google distinct. L’autorisation Google est en lecture seule au niveau de la boîte ; MailGuard ne demande les objets des derniers emails que sur commande et ne traite que le corps du message choisi. Aucun envoi, changement, pièce jointe ouverte ni stockage applicatif du contenu. Le jeton est conservé en mémoire serveur, jusqu’à 15 minutes, sans renouvellement. La révocation reste possible dans votre compte Google.</p>
        <h2>Cookies et stockage du navigateur</h2>
        <p>La connexion et la sécurité utilisent des mécanismes essentiels de session. Votre choix de confidentialité est mémorisé localement pour 180 jours. La mesure d’audience par Runable est facultative. Elle ne se charge qu’après accord et ne mesure que l’accueil et la page de confidentialité, hors paramètres d’URL. Vous pouvez retirer cet accord ici ; le retrait ne supprime pas les événements déjà envoyés.</p>
        <PrivacyLink />
        <h2>Opérateur et droits</h2>
        <p>
          L’identité juridique, l’adresse et le contact de l’opérateur ne sont pas encore
          renseignés. Les durées de conservation, le processus de suppression de compte, les
          sous-traitants, transferts et les analytics intégrés par la plateforme doivent être
          validés avant ouverture au public.
        </p>
        <h2>Limites d’utilisation</h2>
        <p>
          Aucun score ne constitue un verdict, une garantie ou une vérification factuelle. Les
          modèles nécessitent une validation terrain. Les licences des corpus doivent être revues
          avant toute exploitation commerciale. Verity utilise FEVER : conditions Wikipedia et CC
          BY-SA, attribution et partage à l’identique requis ; revue juridique à finaliser.
        </p>
      </main>
      <Footer />
    </div>
  );
}
