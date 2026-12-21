import { Navigate, useLocation } from 'react-router-dom';
import { ContentPage } from './ContentPage.tsx';
import { SOLUTIONS_PAGES } from '../data/pages/solutions.ts';

export default function SolutionsSection() {
  const { pathname } = useLocation();
  const content = SOLUTIONS_PAGES[pathname];
  if (!content) return <Navigate to="/404" replace />;
  return <ContentPage content={content} archetype="solutions" />;
}
