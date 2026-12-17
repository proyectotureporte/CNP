import InterAppScope from '@/components/layout/InterAppScope';
import PanelShell from '@/components/panel/PanelShell';

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <InterAppScope>
      <PanelShell>{children}</PanelShell>
    </InterAppScope>
  );
}
