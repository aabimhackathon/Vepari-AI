import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/SiteLayout.tsx';
import { WorkspaceLayout } from './components/WorkspaceLayout.tsx';
import { AuthProvider } from './context/AuthContext.tsx';
import { AdminGuard, ProtectedRoute } from './components/auth/AuthGuards.tsx';
import { LoadingFallback, SiteErrorBoundary } from './components/SystemStates.tsx';

const HomePage = lazy(() => import('./pages/HomePage.tsx'));
const PlatformSection = lazy(() => import('./pages/PlatformSection.tsx'));
const MultilingualPage = lazy(() => import('./pages/MultilingualPage.tsx'));
const JourneySection = lazy(() => import('./pages/JourneySection.tsx'));
const NetworkSection = lazy(() => import('./pages/NetworkSection.tsx'));
const SolutionsSection = lazy(() => import('./pages/SolutionsSection.tsx'));
const AboutLegalSection = lazy(() => import('./pages/AboutLegalSection.tsx'));
const ResourcesPage = lazy(() =>
  import('./pages/ResourcesPage.tsx').then((m) => ({ default: m.ResourcesPage })),
);
const ResourceTopicPage = lazy(() => import('./pages/ResourceTopicPage.tsx'));
const UpdatesPage = lazy(() => import('./pages/UpdatesPage.tsx'));
const ContactPage = lazy(() => import('./pages/ContactPage.tsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.tsx'));

const SignInPage = lazy(() => import('./pages/auth/SignInPage.tsx'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage.tsx'));
const VerifyEmailPage = lazy(() => import('./pages/auth/VerifyEmailPage.tsx'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage.tsx'));
const WorkspaceEntryPage = lazy(() => import('./pages/app/WorkspaceEntryPage.tsx'));
const DashboardPage = lazy(() => import('./pages/app/DashboardPage.tsx'));
const OnboardingPage = lazy(() => import('./pages/app/OnboardingPage.tsx'));
const JoinInvitePage = lazy(() => import('./pages/app/JoinInvitePage.tsx'));
const CompanySettingsPage = lazy(() => import('./pages/app/CompanySettingsPage.tsx'));
const TeamPage = lazy(() => import('./pages/app/TeamPage.tsx'));
const AccountingPage = lazy(() => import('./pages/app/AccountingPage.tsx'));
const SalesPage = lazy(() => import('./pages/app/SalesPage.tsx'));
const ExpensesPage = lazy(() => import('./pages/app/ExpensesPage.tsx'));
const CreditPage = lazy(() => import('./pages/app/CreditPage.tsx'));
const PaperworkPage = lazy(() => import('./pages/app/PaperworkPage.tsx'));
const CompliancePage = lazy(() => import('./pages/app/CompliancePage.tsx'));
const CapitalPage = lazy(() => import('./pages/app/CapitalPage.tsx'));
const MentorshipPage = lazy(() => import('./pages/app/MentorshipPage.tsx'));
const NetworkPage = lazy(() => import('./pages/app/NetworkPage.tsx'));
const ExplorePage = lazy(() => import('./pages/app/ExplorePage.tsx'));
const EstablishPage = lazy(() => import('./pages/app/EstablishPage.tsx'));
const GrowPage = lazy(() => import('./pages/app/GrowPage.tsx'));
const CoFounderPage = lazy(() => import('./pages/app/CoFounderPage.tsx'));
const NotificationsPage = lazy(() => import('./pages/app/NotificationsPage.tsx'));
const MarketsPage = lazy(() => import('./pages/app/MarketsPage.tsx'));
const IntelligencePage = lazy(() => import('./pages/app/IntelligencePage.tsx'));
const MonitoringPage = lazy(() => import('./pages/app/MonitoringPage.tsx'));
const IndustryDirectoryPage = lazy(() => import('./pages/app/IndustryDirectoryPage.tsx'));
const IdeaLabPage = lazy(() => import('./pages/app/IdeaLabPage.tsx'));
const EdpPage = lazy(() => import('./pages/app/EdpPage.tsx'));
const AdminConsolePage = lazy(() => import('./pages/app/AdminConsolePage.tsx'));

const PLATFORM_PATHS = [
  '/platform',
  '/platform/business-operating-system',
  '/platform/ai-co-founder',
  '/platform/business-memory',
  '/platform/financial-intelligence',
  '/platform/credit-intelligence',
  '/platform/business-operations',
  '/platform/market-intelligence',
  '/platform/inventory',
  '/platform/accounting',
  '/platform/banking',
  '/platform/tax-and-compliance',
  '/platform/documents',
] as const;

const JOURNEY_PATHS = [
  '/business-journey',
  '/business-journey/explore',
  '/business-journey/establish',
  '/business-journey/operate',
  '/business-journey/grow',
  '/business-journey/transitions',
] as const;

const NETWORK_PATHS = [
  '/business-growth-network',
  '/business-growth-network/connect',
  '/business-growth-network/guidance',
  '/business-growth-network/funding',
  '/business-growth-network/business-services',
] as const;

const SOLUTIONS_PATHS = [
  '/solutions',
  '/solutions/aspiring-entrepreneurs',
  '/solutions/informal-businesses',
  '/solutions/micro-businesses',
  '/solutions/small-businesses',
  '/solutions/medium-businesses',
  '/solutions/collectives',
  '/solutions/multi-business-organisations',
] as const;

const RESOURCE_TOPIC_PATHS = [
  '/resources/entrepreneurship',
  '/resources/finance-and-accounting',
  '/resources/banking-and-credit',
  '/resources/government-schemes',
  '/resources/compliance',
  '/resources/templates',
] as const;

const ABOUT_LEGAL_PATHS = [
  '/about',
  '/about/vision-and-mission',
  '/about/our-approach',
  '/about/our-story',
  '/about/our-philosophy',
  '/about/impact',
  '/about/team',
  '/privacy-policy',
  '/terms-and-conditions',
  '/cookie-policy',
  '/refund-policy',
  '/data-protection',
  '/security',
  '/accessibility',
] as const;

const CONTACT_PATHS = [
  '/contact',
  '/contact/general',
  '/contact/partnerships',
  '/contact/media',
  '/contact/support',
] as const;

function PublicSiteRoutes() {
  return (
    <SiteLayout>
      <Suspense fallback={<LoadingFallback />}>
        <Routes>
          {/* A. Main (1 route) */}
          <Route path="/" element={<HomePage />} />

          {/* B. Platform (14 routes) */}
          {PLATFORM_PATHS.map((path) => (
            <Route key={path} path={path} element={<PlatformSection />} />
          ))}
          <Route path="/platform/multilingual" element={<MultilingualPage />} />

          {/* C. Business Journey (6 routes) */}
          {JOURNEY_PATHS.map((path) => (
            <Route key={path} path={path} element={<JourneySection />} />
          ))}

          {/* D. Business Growth Network (5 routes) */}
          {NETWORK_PATHS.map((path) => (
            <Route key={path} path={path} element={<NetworkSection />} />
          ))}

          {/* E. Business Solutions (8 routes) */}
          {SOLUTIONS_PATHS.map((path) => (
            <Route key={path} path={path} element={<SolutionsSection />} />
          ))}

          {/* F. Resources (11 routes) */}
          <Route path="/resources" element={<ResourcesPage view="overview" />} />
          <Route path="/resources/business-guides" element={<ResourcesPage view="guides" />} />
          <Route path="/resources/knowledge-centre" element={<ResourcesPage view="knowledge" />} />
          <Route
            path="/resources/frequently-asked-questions"
            element={<ResourcesPage view="faq" />}
          />
          <Route path="/resources/glossary" element={<ResourcesPage view="glossary" />} />
          {RESOURCE_TOPIC_PATHS.map((path) => (
            <Route key={path} path={path} element={<ResourceTopicPage />} />
          ))}

          {/* G. News & Updates (5 static routes + dynamic article view) */}
          <Route path="/updates" element={<UpdatesPage view="all" />} />
          <Route path="/updates/announcements" element={<UpdatesPage view="announcements" />} />
          <Route path="/updates/product-updates" element={<UpdatesPage view="product-updates" />} />
          <Route path="/updates/events" element={<UpdatesPage view="events" />} />
          <Route path="/updates/media" element={<UpdatesPage view="media" />} />
          <Route path="/updates/:slug" element={<UpdatesPage isArticle />} />

          {/* H. About & Legal (14 routes) */}
          {ABOUT_LEGAL_PATHS.map((path) => (
            <Route key={path} path={path} element={<AboutLegalSection />} />
          ))}

          {/* I. Contact (5 routes) */}
          {CONTACT_PATHS.map((path) => (
            <Route key={path} path={path} element={<ContactPage />} />
          ))}

          {/* J. Custom 404 & Unknown Route Fallback */}
          <Route path="/404" element={<NotFoundPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </SiteLayout>
  );
}

export default function App() {
  return (
    <SiteErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<LoadingFallback />}>
            <Routes>
              {/* Authentication routes (AuthShell) */}
              <Route path="/auth/sign-in" element={<SignInPage />} />
              <Route path="/auth/register" element={<RegisterPage />} />
              <Route path="/auth/verify-email" element={<VerifyEmailPage />} />
              <Route path="/auth/reset-password" element={<ResetPasswordPage />} />

              {/* Authenticated workspace shell routes */}
              <Route
                path="/app"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <DashboardPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/onboarding"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <OnboardingPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/join"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <JoinInvitePage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/co-founder"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <CoFounderPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/explore"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <ExplorePage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/establish"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <EstablishPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/grow"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <GrowPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/accounting"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <AccountingPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/sales"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <SalesPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/expenses"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <ExpensesPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/credit"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <CreditPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/paperwork"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <PaperworkPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/compliance"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <CompliancePage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/capital"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <CapitalPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/network"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <NetworkPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/mentorship"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <MentorshipPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/edp"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <EdpPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/team"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <TeamPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/company"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <CompanySettingsPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/notifications"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <NotificationsPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/markets"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <MarketsPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/intelligence"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <IntelligencePage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/monitoring"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <MonitoringPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/industry-directory"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <IndustryDirectoryPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/idea-lab"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <IdeaLabPage />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/app/account"
                element={
                  <ProtectedRoute>
                    <WorkspaceLayout>
                      <WorkspaceEntryPage view="account" />
                    </WorkspaceLayout>
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <AdminGuard>
                    <WorkspaceLayout>
                      <AdminConsolePage />
                    </WorkspaceLayout>
                  </AdminGuard>
                }
              />

              {/* Public website shell (all 69 canonical static routes + dynamic updates + 404) */}
              <Route path="*" element={<PublicSiteRoutes />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </SiteErrorBoundary>
  );
}
