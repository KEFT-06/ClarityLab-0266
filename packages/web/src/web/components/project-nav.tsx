import { Link, useLocation } from "wouter";
import { ShieldCheck, Combine, Newspaper, ArrowUpRight } from "lucide-react";
export default function ProjectNav() {
  const [location] = useLocation();
  return (
    <div className="project-bar">
      <span className="suite-name">
        ML WORKSPACE <span>/</span> 03 PROJETS
      </span>
      <nav aria-label="Projets">
        <Link href="/" className={location === "/" ? "selected" : ""}>
          <ShieldCheck size={13} /> MailGuard
        </Link>
        <Link href="/clearmatch" className={location === "/clearmatch" ? "selected" : ""}>
          <Combine size={13} /> ClearMatch <ArrowUpRight size={11} />
        </Link>
        <Link href="/fake-news" className={location === "/fake-news" ? "selected" : ""}>
          <Newspaper size={13} /> Fake News
        </Link>
      </nav>
    </div>
  );
}
