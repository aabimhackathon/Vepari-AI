import { Navigate, useLocation } from 'react-router-dom';
import { ContentPage } from './ContentPage.tsx';
import { PLATFORM_PAGES } from '../data/pages/platform.ts';

export default function PlatformSection() {
  const { pathname } = useLocation();
  const content = PLATFORM_PAGES[pathname];
  if (!content) return <Navigate to="/404" replace />;
  return <ContentPage content={content} archetype="platform" />;
}
