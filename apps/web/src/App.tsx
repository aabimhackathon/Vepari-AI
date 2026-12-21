import { Suspense, lazy } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { SiteLayout } from './components/SiteLayout.tsx';
import { FirebaseProvider } from './components/FirebaseProvider.tsx';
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

export default function App() {
  return (
    <SiteErrorBoundary>
      <FirebaseProvider>
        <BrowserRouter>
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
        </BrowserRouter>
      </FirebaseProvider>
    </SiteErrorBoundary>
  );
}
