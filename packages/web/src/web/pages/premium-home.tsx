import * as Dialog from "@radix-ui/react-dialog";
import * as Accordion from "@radix-ui/react-accordion";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { motion, MotionConfig, useReducedMotion } from "motion/react";
import { Link } from "wouter";
import { Button } from "../components/ui/button";
import { PrivacyLink } from "../components/privacy";
import { Brand } from "./clarity";

const workshops = [
  { id: "01", name: "MailGuard", avatar: "mailguard", href: "/mailguard", category: "Courrier", description: "Vérifiez si un e-mail ressemble à du spam et voyez quels mots ont influencé le score." },
  { id: "02", name: "ClearMatch", avatar: "clearmatch", href: "/clearmatch", category: "Contacts", description: "Comparez les doublons d’un CSV ligne par ligne. Le fichier d’origine reste intact." },
  { id: "03", name: "Verity", avatar: "verity", href: "/fake-news", category: "Affirmations", description: "Examinez les signaux d’un texte en anglais. Verity ne consulte pas de preuves et ne vérifie pas les faits." },
  { id: "04", name: "OpsPilot", avatar: "opspilot", href: "/gestion", category: "Gestion", description: "Suivez vos stocks, consultez vos prévisions et retrouvez les passages utiles dans vos documents." },
];
const faq = [
  { q: "Mes analyses sont-elles sauvegardées ?", a: "Les analyses MailGuard, ClearMatch et Verity ne sont pas enregistrées dans votre compte. Les documents importés dans Gestion restent dans l’espace de votre entreprise." },
  { q: "Les scores sont-ils des garanties ?", a: "Non. Les modèles sont évalués sur des corpus de référence. Vérifiez les résultats sur vos propres données avant d’agir." },
  { q: "Que mesure Verity ?", a: "Verity compare le vocabulaire d’une affirmation aux textes annotés dans FEVER. Il ne recherche aucune source et ne vérifie pas la vérité d’une affirmation." },
  { q: "ClarityLab est-il disponible commercialement ?", a: "Non. ClarityLab est en pilote. Certaines licences, les informations légales et des vérifications de sécurité restent à finaliser avant un lancement public." },
];

function Home() {
  const reduce = useReducedMotion();
  const ease = [0.22, 1, 0.36, 1] as const;
  const enter = (delay = 0) => ({ initial: reduce ? false as const : { opacity: 0, y: 18 }, animate: { opacity: 1, y: 0 }, transition: { duration: reduce ? 0 : 0.68, delay: reduce ? 0 : delay, ease } });
  return (
    <div className="cl-public premium-home studio">
      <a className="cl-skip" href="#contenu">Aller au contenu</a>
      <header className="cl-header studio-header">
        <Brand />
        <nav className="cl-public-desktop" aria-label="Navigation principale">
          <a href="#outils">Les ateliers</a><a href="#methode">Notre approche</a>
          <Link href="/connexion">Connexion</Link>
          <Button asChild variant="outline"><Link href="/inscription">Créer un compte <ArrowUpRight size={15} /></Link></Button>
        </nav>
        <Dialog.Root>
          <Dialog.Trigger asChild><Button variant="outline" className="cl-public-mobile" aria-label="Ouvrir le menu"><Menu size={18} /> Menu</Button></Dialog.Trigger>
          <Dialog.Portal><Dialog.Overlay className="cl-overlay" /><Dialog.Content className="cl-dialog">
            <Dialog.Title>ClarityLab</Dialog.Title><Dialog.Description>Navigation principale</Dialog.Description>
            <Dialog.Close className="cl-dialog-close" aria-label="Fermer"><X size={20} /></Dialog.Close>
            <Dialog.Close asChild><a href="#outils">Les ateliers</a></Dialog.Close><Dialog.Close asChild><a href="#methode">Notre approche</a></Dialog.Close>
            <Dialog.Close asChild><Link href="/connexion">Connexion</Link></Dialog.Close><Dialog.Close asChild><Link href="/inscription">Créer un compte</Link></Dialog.Close>
          </Dialog.Content></Dialog.Portal>
        </Dialog.Root>
      </header>
      <main id="contenu">
        <section className="studio-hero" aria-labelledby="studio-title">
          <div className="studio-copy">
            <motion.p {...enter()} className="studio-kicker"><span /> Ateliers d’analyse</motion.p>
            <motion.h1 {...enter(.07)} id="studio-title">Voir clair<br />dans <em>vos données.</em></motion.h1>
            <motion.p {...enter(.14)} className="studio-intro">Quatre outils pour examiner un e-mail, nettoyer un fichier de contacts, étudier une affirmation ou suivre vos stocks.</motion.p>
            <motion.div {...enter(.2)} className="studio-actions">
              <Button asChild size="lg"><Link href="/inscription">Créer mon espace <ArrowRight size={17} /></Link></Button>
              <a className="studio-text-link" href="#outils">Explorer les ateliers <ArrowDown size={15} /></a>
            </motion.div>
          </div>
          <motion.figure {...enter(.12)} className="studio-plate">
            <div className="studio-plate-label"><span>ClarityLab</span><span>Planche n° 01</span></div>
            <motion.img src="/images/claritylab/refraction.svg" width="640" height="560" alt="" initial={reduce ? false : { scale: .94, rotate: -4, opacity: .15 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ duration: reduce ? 0 : 1.35, ease }} />
            <motion.span className="studio-plate-rule" initial={reduce ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: reduce ? 0 : .9, ease, delay: reduce ? 0 : .28 }} />
            <figcaption><span>Étude de réfraction</span><span>01 / CL</span></figcaption>
          </motion.figure>
        </section>
        <div className="studio-index"><span>Sommaire</span><a href="#outils"><span>01–04</span> Les ateliers <ArrowDown size={14} /></a><span>Version pilote</span></div>
        <section id="outils" className="studio-workshops" aria-labelledby="workshops-title">
          <div className="studio-section-head"><div><p className="studio-kicker">01 — Le répertoire</p><h2 id="workshops-title">Les ateliers.</h2></div><p>Chaque atelier répond à une question précise. Retrouvez les résultats et leurs limites au même endroit.</p></div>
          <div className="studio-workshop-list">
            {workshops.map((item, index) => <motion.article key={item.id} className="studio-row" initial={reduce ? false : { y: 10 }} whileInView={{ y: 0 }} viewport={{ once: true, amount: .25 }} transition={{ duration: reduce ? 0 : .48, ease, delay: reduce ? 0 : index % 2 * .05 }}>
              <span className="studio-row-number">{item.id}</span>
              <div className="studio-portrait"><img src={`/images/claritylab/${item.avatar}.webp`} width="360" height="360" loading="lazy" alt="" /></div>
              <div className="studio-row-title"><p>{item.category}</p><h3>{item.name}</h3></div>
              <p className="studio-row-description">{item.description}</p>
              <Link className="studio-row-link" href={item.href} aria-label={`Ouvrir ${item.name}`}>Ouvrir <ArrowUpRight size={19} /></Link>
            </motion.article>)}
          </div>
          <p className="studio-portrait-note">Portraits fictifs générés par IA, utilisés comme repères pour les ateliers.</p>
        </section>
        <section id="methode" className="studio-method" aria-labelledby="method-title">
          <div><p className="studio-kicker">02 — Notre approche</p><h2 id="method-title">L’outil vous aide.<br /><em>Vous décidez.</em></h2></div>
          <dl><div><dt>Lire le résultat</dt><dd>MailGuard montre les mots qui font monter ou baisser le score. OpsPilot indique les documents et données de stock utilisés.</dd></div><div><dt>Vérifier avant d’agir</dt><dd>ClearMatch vous laisse comparer chaque paire avant de valider un doublon. Verity n’est pas un outil de vérification des faits.</dd></div></dl>
        </section>
        <section className="studio-faq" aria-labelledby="questions-title">
          <div><p className="studio-kicker">03 — Mode d’emploi</p><h2 id="questions-title">Questions<br />courantes.</h2></div>
          <Accordion.Root type="single" collapsible className="studio-accordion">
            {faq.map(({ q, a }, i) => <Accordion.Item key={q} value={String(i)}><Accordion.Header><Accordion.Trigger>{q}<ChevronDown size={18} /></Accordion.Trigger></Accordion.Header><Accordion.Content className="studio-accordion-body"><p>{a}</p></Accordion.Content></Accordion.Item>)}
          </Accordion.Root>
        </section>
      </main>
      <footer className="cl-footer studio-footer"><Brand /><Link href="/confidentialite">Confidentialité & conditions</Link><PrivacyLink /></footer>
    </div>
  );
}

export default function PremiumHome() {
  return <MotionConfig reducedMotion="user"><Home /></MotionConfig>;
}
