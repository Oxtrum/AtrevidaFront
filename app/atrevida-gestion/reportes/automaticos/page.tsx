'use client';

import { Mail } from 'lucide-react';
import { AdminPageShell, PageHeader } from '@/components/AdminConfig';
import { ReportesAutomaticosPanel } from '@/components/AdminReportes';

// Como el resto de reportes con dinero: solo admin_sys (el endpoint también lo exige).
const ROLES = ['admin_sys'];

export default function ReportesAutomaticosPage() {
  return (
    <AdminPageShell roles={ROLES}>
      <PageHeader
        kicker="Finanzas"
        kickerIcon={<Mail size={14} strokeWidth={2} />}
        title="Reportes automáticos"
        accentWord="automáticos"
        subtitle="El reporte diario, semanal y mensual que llega por correo a las 22:00: míralo, descárgalo en PDF o JSON, reenvíalo y revisa los envíos."
      />
      <ReportesAutomaticosPanel />
    </AdminPageShell>
  );
}
