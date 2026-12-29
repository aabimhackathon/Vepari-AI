import { NetworkDashboardWorkspace } from '../../components/network/NetworkDashboardWorkspace.tsx';
import { SeoHead } from '../../components/SeoHead.tsx';

export default function NetworkPage() {
  return (
    <>
      <SeoHead
        title="Business Growth Network — Vepari AI"
        description="Global entrepreneurial networking: discover founders, suppliers, buyers, trade partners, chambers of commerce, and collaborative opportunities."
        path="/app/network"
      />
      <NetworkDashboardWorkspace />
    </>
  );
}
