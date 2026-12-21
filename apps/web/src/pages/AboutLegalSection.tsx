import { Navigate, useLocation } from 'react-router-dom';
import { ContentPage } from './ContentPage.tsx';
import { ABOUT_AND_LEGAL_PAGES } from '../data/pages/aboutAndLegal.ts';

export default function AboutLegalSection() {
  const { pathname } = useLocation();
  const content = ABOUT_AND_LEGAL_PAGES[pathname];
  if (!content) return <Navigate to="/404" replace />;
  return <ContentPage content={content} />;
}
