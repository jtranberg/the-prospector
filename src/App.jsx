import PublicSeoLinks from "./components/common/PublicSeoLinks.jsx";
import { useEffect, useRef, useState } from "react";
import { Link, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import "./App.css";
import { updatePublicPageMetadata } from "./lib/publicPageMetadata";
import LandingPage from "./pages/LandingPage";
import InvitePlayerPage from "./pages/InvitePlayerPage";
import { readInvitationSession } from "./lib/invitationSession";
import PricingPage from "./pages/pricing/PricingPage";
import RoleDashboardRouter from "./pages/dashboards/RoleDashboardRouter";
import DashboardPage from "./pages/DashboardPage";
import PlayerDashboardPage from "./pages/dashboards/PlayerDashboardPage";
import FamilyDashboardPage from "./pages/dashboards/FamilyDashboardPage";
import FanDashboardPage from "./pages/dashboards/FanDashboardPage";
import MediaDashboardPage from "./pages/dashboards/MediaDashboardPage";
import TeamDashboardPage from "./pages/dashboards/TeamDashboardPage";
import ProspectsPage from "./pages/ProspectsPage";
import ProspectProfilePage from "./pages/ProspectProfilePage";
import CookiePolicyPage from "./pages/CookiePolicyPage";
import ContactPage from "./pages/ContactPage";
import TrustCenterPage from "./pages/legal/TrustCenterPage";
import PrivacyPolicyPage from "./pages/legal/PrivacyPolicyPage";
import SecurityPage from "./pages/legal/SecurityPage";
import ResponsibleAIPage from "./pages/legal/ResponsibleAIPage";
import DataSourcesPage from "./pages/legal/DataSourcesPage";
import CompliancePage from "./pages/legal/CompliancePage";
import AboutPage from "./pages/legal/AboutPage";
import TermsOfServicePage from "./pages/legal/TermsOfServicePage";
import ReleaseNotesPage from "./pages/legal/ReleaseNotesPage";
import AccessibilityPage from "./pages/legal/AccessibilityPage";
import SystemArchitecturePage from "./pages/legal/SystemArchitecturePage";
import RefundPolicyPage from "./pages/legal/RefundPolicyPage";
import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import ChangePasswordPage from "./pages/auth/ChangePasswordPage";
import DeleteAccountDataPage from "./pages/auth/DeleteAccountDataPage";
import WorldProspectMap from "./components/WorldProspectMap";
import WorkspaceSettingsPage from "./pages/workspace/WorkspaceSettingsPage";
import ProtectedRoute from "./components/auth/ProtectedRoute";
import CookieConsentBanner from "./components/common/CookieConsentBanner";
import ProspectorAssistant from "./components/common/ProspectorAssistant";
import AdminClaimsPage from "./pages/admin/AdminClaimsPage";
import MediaCertificationApprovalsPage from "./pages/admin/MediaCertificationApprovalsPage";
import { loadCsvProspects } from "./lib/prospectMapper";
import { sharedRead } from "./lib/dashboardSession";
import { loadProspects } from "./lib/liveProspects";
import { getProspectScore } from "./lib/prospectScoring";
import { useAuth } from "./hooks/useAuth";
import ScoutSubscriptionPage from "./pages/subscribe/ScoutSubscriptionPage";
import BillingSuccessPage from "./pages/billing/BillingSuccessPage";
import AdminSubscriptionsPage from "./pages/admin/AdminSubscriptionsPage";
import BillingPage from "./pages/billing/BillingPage";
import SubscriptionRoute from "./pages/subscribe/SubscriptionRoute";
import PlayerSubscriptionPage from "./pages/subscribe/PlayerSubscriptionPage";
import FamilySubscriptionPage from "./pages/subscribe/FamilySubscriptionPage";
import FanSubscriptionPage from "./pages/subscribe/FanSubscriptionPage";
import MediaSubscriptionPage from "./pages/subscribe/MediaSubscriptionPage";
import PlayerTimelinePage from "./pages/PlayerTimelinePage";
import { hasProductAccess } from "./utils/productAccess";
import ActivityTracker from "./components/common/ActivityTracker";
import TrialAnalyticsPage from "./pages/admin/TrialAnalyticsPage";
import MediaRadar from "./components/MediaRadar";

// Local Vite development only. Production builds always use the real guards.
const LOCAL_DEV_ACCESS =
  import.meta.env.DEV &&
  ["localhost", "127.0.0.1", "[::1]", "::1"].includes(window.location.hostname);

function LocalProtectedRoute({ children }) {
  return LOCAL_DEV_ACCESS ? (
    children
  ) : (
    <ProtectedRoute>{children}</ProtectedRoute>
  );
}

function LocalSubscriptionRoute({ children }) {
  return LOCAL_DEV_ACCESS ? (
    children
  ) : (
    <SubscriptionRoute>{children}</SubscriptionRoute>
  );
}

const DEV_DASHBOARDS = [
  { role: "player", label: "Player", Component: PlayerDashboardPage },
  { role: "family", label: "Family", Component: FamilyDashboardPage },
  { role: "fan", label: "Fan", Component: FanDashboardPage },
  { role: "media", label: "Media", Component: MediaDashboardPage },
  { role: "team", label: "Team", Component: TeamDashboardPage },
  { role: "scout", label: "Scout", Component: DashboardPage },
];

function DevDashboardMenu() {
  return (
    <details style={{ margin: "1rem auto", padding: "1rem", maxWidth: 1200 }}>
      <summary style={{ cursor: "pointer", fontWeight: 700 }}>
        Local development: choose a dashboard
      </summary>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.75rem",
          marginTop: "1rem",
        }}
      >
        {DEV_DASHBOARDS.map(({ role, label }) => (
          <Link
            className="button-link secondary"
            key={role}
            to={`/dev/${role}`}
          >
            {label}
          </Link>
        ))}
        <Link className="button-link secondary" to="/prospects">
          Prospect Database
        </Link>
        <Link className="button-link secondary" to="/map">
          Map
        </Link>
        <Link className="button-link secondary" to="/timeline">
          Timeline
        </Link>
      </div>
    </details>
  );
}

const csvProspects = loadCsvProspects();
function App() {
  const [prospects, setProspects] = useState(csvProspects);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef(null);
  const location = useLocation();
  const isLandingPage = location.pathname === "/";
  const { user, token, logout, isAuthenticated } = useAuth();
  useEffect(() => {
    if (!accountMenuOpen) return;
    function handlePointerDown(event) {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(event.target)
      ) {
        setAccountMenuOpen(false);
      }
    }
    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setAccountMenuOpen(false);
      }
    }
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [accountMenuOpen]);
  useEffect(() => {
    const publicTitle = updatePublicPageMetadata(location.pathname);
    if (publicTitle) {
      document.title = publicTitle;
      return;
    }
    const workspaceName =
      user?.workspaceName?.trim() ||
      (user?.name ? `${user.name}'s Prospector` : "The Prospector");
    document.title = workspaceName;
  }, [location.pathname, user?.workspaceName, user?.name]);
  useEffect(() => {
    async function loadMongoProspects() {
      try {
        const mongoPlayers = await sharedRead("initial-list", () => loadProspects(100));
        if (mongoPlayers.length > 0) {
          setProspects(mongoPlayers);
        }
      } catch (error) {
        console.error("Using CSV fallback:", error.message);
      }
    }
    loadMongoProspects();
  }, []);
  const rankedProspects = [...prospects].sort(
    (a, b) => getProspectScore(b) - getProspectScore(a),
  );
  // const FOOTBALL_APP_URL = import.meta.env.VITE_FOOTBALL_APP_URL || "";
  const mySports = [
    {
      key: "hockey",
      label: "Hockey Prospector",
      href: "/dashboard",
      external: false,
    },
    // {
    //   key: "football",
    //   label: "🏈 Football Prospects",
    //   href: FOOTBALL_APP_URL,
    //   external: true,
    // },
  ];
  return (
    <>
      <ActivityTracker />
      {!isLandingPage && (
        <nav className="top-nav">
          <div className="mobile-nav-header">
            <strong>
              {user?.workspaceName?.trim() ||
                (user?.name ? `${user.name}'s Prospector` : "The Prospector")}
            </strong>
          </div>
          <div className={`nav-links ${mobileMenuOpen ? "open" : ""}`}>
            <Link
              to="/dashboard"
              className="nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Dashboard
            </Link>
            <Link
              to="/prospects"
              className="nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Prospect Database
            </Link>
            <Link to="/invite" className="nav-link" onClick={() => setMobileMenuOpen(false)}>Invite a Player</Link>
            <Link
              to="/trust"
              className="nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Trust Center
            </Link>
            <Link
              to="/contact"
              className="nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Contact
            </Link>
            <a
              href={(import.meta.env.DEV ? "/blog/index.html" : "/blog/") + (isAuthenticated ? "?from=app" : "")}
              className="nav-link"
              onClick={() => setMobileMenuOpen(false)}
            >
              Hockey features
            </a>
          </div>
          <div className="nav-auth">
            {isAuthenticated ? (
              <div className="account-menu" ref={accountMenuRef}>
                <button
                  className="account-button"
                  type="button"
                  onClick={() => setAccountMenuOpen((open) => !open)}
                  aria-expanded={accountMenuOpen}
                >
                  <span>{user?.workspaceName || user?.name || "Account"}</span>
                  <ChevronDown size={16} aria-hidden="true" />
                </button>
                {accountMenuOpen && (
                  <div className="account-dropdown">
                    <div className="account-summary">
                      <strong>{user?.workspaceName || "My Prospector"}</strong>
                    </div>
                    <div className="account-divider" />
                    <div className="account-section-title">My Sports</div>
                    {mySports.map((sport) => {
                      if (!hasProductAccess(user, sport.key)) {
                        return null;
                      }
                      if (sport.external) {
                        if (!sport.href) {
                          return (
                            <button
                              key={sport.key}
                              type="button"
                              disabled
                              title="Football Prospector URL is not configured"
                            >
                              {sport.label}
                            </button>
                          );
                        }
                        return (
                          <a
                            key={sport.key}
                            href={sport.href}
                            target="_self"
                            rel="noreferrer"
                            onClick={() => {
                              setAccountMenuOpen(false);
                              setMobileMenuOpen(false);
                            }}
                          >
                            {sport.label}
                          </a>
                        );
                      }
                      return (
                        <Link
                          key={sport.key}
                          to={sport.href}
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setMobileMenuOpen(false);
                          }}
                        >
                          {sport.label}
                        </Link>
                      );
                    })}
                    <div className="account-divider" />
                    <div className="account-section-title">Account</div>
                    <Link
                      to="/workspace-settings"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      Workspace Settings
                    </Link>
                    {user?.platformRole === "ADMIN" && (
                      <>
                        <Link
                          to="/admin/claims"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setMobileMenuOpen(false);
                          }}
                        >
                          Player Claim Approvals
                        </Link>
                        <Link
                          to="/admin/media-certifications"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setMobileMenuOpen(false);
                          }}
                        >
                          Media Certification Approvals
                        </Link>
                        <Link
                          to="/admin/subscriptions"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setMobileMenuOpen(false);
                          }}
                        >
                          Subscription Manager
                        </Link>
                        <Link
                          to="/admin/trials"
                          className="nav-link"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setMobileMenuOpen(false);
                          }}
                        >
                          Trial Activity
                        </Link>
                      </>
                    )}

                    <Link
                      to="/trust"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      Trust Center
                    </Link>
                    <Link
                      to="/change-password"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      Change Password
                    </Link>
                    <Link
                      to="/delete-my-data"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      Delete My Account Data
                    </Link>
                    <Link
                      to="/billing"
                      onClick={() => {
                        setAccountMenuOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      Billing
                    </Link>
                    <span className="session-badge">Secure Session</span>
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        setAccountMenuOpen(false);
                        setMobileMenuOpen(false);
                      }}
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <Link
                  to="/login"
                  className="nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  className="nav-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Register
                </Link>
              </>
            )}
          </div>
          <button
            className="hamburger-button"
            type="button"
            onClick={() => setMobileMenuOpen((open) => !open)}
            aria-label="Toggle navigation menu"
          >
            ☰
          </button>
        </nav>
      )}
      {isAuthenticated && token && user?.workspaceType==="MEDIA" && user?.mediaCertId && user?.mediaCertificationStatus==="approved" && (user?.lifetimeAccess || user?.platformRole==="ADMIN" || ["active","trialing"].includes(user?.subscriptionStatus)) && <MediaRadar key={user.id} token={token}/>}
      {LOCAL_DEV_ACCESS && <DevDashboardMenu />}
      <Routes>
        {LOCAL_DEV_ACCESS && (
          <>
            <Route
              path="/dev"
              element={
                <main className="app-shell">
                  <section className="dashboard-card">
                    <h1>Local Dashboard Development</h1>
                    <p>
                      Open the dashboard selector above to view Player, Family,
                      Fan, Media, Team, or Scout.
                    </p>
                    <p>API actions still require valid backend credentials.</p>
                  </section>
                </main>
              }
            />
            {DEV_DASHBOARDS.map(({ role, Component }) => (
              <Route
                key={role}
                path={`/dev/${role}`}
                element={
                  <Component key={`dev:${role}`} prospects={rankedProspects} />
                }
              />
            ))}
            <Route path="/preview/player" element={<PlayerDashboardPage />} />
          </>
        )}
        <Route path="/" element={<LandingPage />} />
        <Route path="/invite" element={<InvitePlayerPage key={location.hash} />} />
        <Route path="/billing/cancel" element={<Navigate to={readInvitationSession() ? "/invite" : "/billing"} replace />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route
          path="/dashboard"
          element={
            <LocalProtectedRoute>
              <LocalSubscriptionRoute>
                <RoleDashboardRouter prospects={rankedProspects} />
              </LocalSubscriptionRoute>
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/prospects"
          element={
            <LocalProtectedRoute>
              <LocalSubscriptionRoute>
                <ProspectsPage prospects={rankedProspects} />
              </LocalSubscriptionRoute>
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/map"
          element={
            <LocalProtectedRoute>
              <LocalSubscriptionRoute>
                <WorldProspectMap
                  prospects={rankedProspects}
                  getProspectScore={getProspectScore}
                />
              </LocalSubscriptionRoute>
            </LocalProtectedRoute>
          }
        />
        <Route path="/trust" element={<TrustCenterPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsOfServicePage />} />
        <Route path="/cookies" element={<CookiePolicyPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/security" element={<SecurityPage />} />
        <Route path="/responsible-ai" element={<ResponsibleAIPage />} />
        <Route path="/data-sources" element={<DataSourcesPage />} />
        <Route path="/compliance" element={<CompliancePage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/release-notes" element={<ReleaseNotesPage />} />
        <Route path="/accessibility" element={<AccessibilityPage />} />
        <Route
          path="/system-architecture"
          element={<SystemArchitecturePage />}
        />
        <Route path="/refund-policy" element={<RefundPolicyPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route
          path="/admin/claims"
          element={
            <LocalProtectedRoute>
              <AdminClaimsPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/admin/media-certifications"
          element={
            <LocalProtectedRoute>
              <MediaCertificationApprovalsPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/admin/trials"
          element={
            <ProtectedRoute>
              <TrialAnalyticsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/subscriptions"
          element={
            <LocalProtectedRoute>
              <AdminSubscriptionsPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/subscribe/scout"
          element={
            <LocalProtectedRoute>
              <ScoutSubscriptionPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/subscribe/family"
          element={
            <LocalProtectedRoute>
              <FamilySubscriptionPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/subscribe/fan"
          element={
            <LocalProtectedRoute>
              <FanSubscriptionPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/subscribe/media"
          element={
            <LocalProtectedRoute>
              <MediaSubscriptionPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/subscribe/player"
          element={
            <LocalProtectedRoute>
              <PlayerSubscriptionPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/billing/success"
          element={
            <LocalProtectedRoute>
              <BillingSuccessPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/workspace-settings"
          element={
            <LocalProtectedRoute>
              <WorkspaceSettingsPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/prospects/:eliteId"
          element={
            <LocalProtectedRoute>
              <LocalSubscriptionRoute>
                <ProspectProfilePage />
              </LocalSubscriptionRoute>
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/timeline"
          element={
            <LocalProtectedRoute>
              <LocalSubscriptionRoute>
                <PlayerTimelinePage />
              </LocalSubscriptionRoute>
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/change-password"
          element={
            <LocalProtectedRoute>
              <ChangePasswordPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/billing"
          element={
            <LocalProtectedRoute>
              <BillingPage />
            </LocalProtectedRoute>
          }
        />
        <Route
          path="/delete-my-data"
          element={
            <LocalProtectedRoute>
              <DeleteAccountDataPage />
            </LocalProtectedRoute>
          }
        />
      </Routes>
      <PublicSeoLinks path={location.pathname.replace(/\/+$/, "") || "/"} />
      {!location.pathname.startsWith("/admin/") && (
        <ProspectorAssistant
          key={isAuthenticated ? String(user?.id || user?._id || "member") : "visitor"}
          user={user}
          token={token}
          isAuthenticated={isAuthenticated}
        />
      )}
      <CookieConsentBanner />
    </>
  );
}
export default App;
