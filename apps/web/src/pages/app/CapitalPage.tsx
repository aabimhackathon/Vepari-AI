import { CapitalDashboardWorkspace } from '../../components/capital/CapitalDashboardWorkspace.tsx';
import { SeoHead } from '../../components/SeoHead.tsx';

export default function CapitalPage() {
  return (
    <>
      <SeoHead
        title="Capital & Funding Assistance — Vepari AI"
        description="Comprehensive capital intelligence: funding requirement estimation, government schemes matching, readiness assessment, and application tracking."
        path="/app/capital"
      />
      <CapitalDashboardWorkspace />
    </>
  );
}
