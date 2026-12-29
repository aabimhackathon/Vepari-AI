import { EdpDashboardWorkspace } from '../../components/edp/EdpDashboardWorkspace.tsx';
import { SeoHead } from '../../components/SeoHead.tsx';

export default function EdpPage() {
  return (
    <>
      <SeoHead
        title="Entrepreneurship Development Programme (EDP) — Vepari AI"
        description="Comprehensive EDP ecosystem covering pre-training readiness assessment, 15 modular curriculum modules, institutional training cohorts, and post-training implementation."
        path="/app/edp"
      />
      <EdpDashboardWorkspace />
    </>
  );
}
