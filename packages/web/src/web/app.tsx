import { PrivacyControls } from "./components/privacy";
import { Route, Switch } from "wouter";
import { lazy, Suspense } from "react";
import PremiumHome from "./pages/premium-home";
const MailGuard = lazy(() => import("./pages/mailguard"));
const Verity = lazy(() => import("./pages/verity"));
const ClearMatch = lazy(() => import("./pages/clearmatch"));
const Integrations = lazy(() => import("./pages/integrations"));
const Gestion = lazy(() => import("./pages/gestion"));
import { Dashboard, AuthPage, Protected, Legal } from "./pages/clarity";
import { Provider } from "./components/provider";
import { AgentFeedback } from "@runablehq/website-runtime";
import "./clarity.css";
import "./premium.css";
import "./trust.css";
import "./studio.css";
function App() {
  return (
    <Provider>
      <Suspense fallback={<div className="cl-loading">Chargement de l’atelier…</div>}>
        <Switch>
          <Route path="/" component={PremiumHome} />
          <Route path="/connexion">
            {" "}
            <AuthPage mode="signin" />{" "}
          </Route>
          <Route path="/inscription">
            {" "}
            <AuthPage mode="signup" />{" "}
          </Route>
          <Route path="/mot-de-passe-oublie">
            {" "}
            <AuthPage mode="forgot" />{" "}
          </Route>
          <Route path="/reinitialiser">
            {" "}
            <AuthPage mode="reset" />{" "}
          </Route>
          <Route path="/confidentialite" component={Legal} />
          <Route path="/integrations"><Protected><Integrations /></Protected></Route>
          <Route path="/dashboard">
            <Protected>
              <Dashboard />
            </Protected>
          </Route>
          <Route path="/gestion/*?">
            <Protected bare>
              <Gestion />
            </Protected>
          </Route>
          <Route path="/mailguard">
            <Protected>
              <MailGuard />
            </Protected>
          </Route>
          <Route path="/clearmatch">
            <Protected>
              <ClearMatch />
            </Protected>
          </Route>
          <Route path="/fake-news">
            <Protected>
              <Verity />
            </Protected>
          </Route>
          <Route>
            <PremiumHome />
          </Route>
        </Switch>
      </Suspense>
      {import.meta.env.DEV && <AgentFeedback />}
      <PrivacyControls />
    </Provider>
  );
}
export default App;
