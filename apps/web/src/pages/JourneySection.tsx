import { Navigate, useLocation } from 'react-router-dom';
import { ContentPage } from './ContentPage.tsx';
import { JOURNEY_PAGES } from '../data/pages/journey.ts';

export default function JourneySection() {
  const { pathname } = useLocation();
  const content = JOURNEY_PAGES[pathname];
  if (!content) return <Navigate to="/404" replace />;
  return <ContentPage content={content} archetype="journey" />;
}
