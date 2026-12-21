import { Navigate, useLocation } from 'react-router-dom';
import { ContentPage } from './ContentPage.tsx';
import { NETWORK_PAGES } from '../data/pages/network.ts';

export default function NetworkSection() {
  const { pathname } = useLocation();
  const content = NETWORK_PAGES[pathname];
  if (!content) return <Navigate to="/404" replace />;
  return <ContentPage content={content} archetype="network" />;
}
