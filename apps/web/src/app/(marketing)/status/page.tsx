import type { Metadata } from 'next';
import { connection } from 'next/server';
import { Suspense } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { getApiHealth } from '@/lib/api/client';

export const metadata: Metadata = {
  title: 'System status',
  robots: { index: false, follow: false },
};

export default function StatusPage() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold tracking-tight">System status</h1>
      <Suspense fallback={<p className="text-muted-foreground">Checking services…</p>}>
        <ServiceStatus />
      </Suspense>
    </div>
  );
}

async function ServiceStatus() {
  await connection();
  const result = await getApiHealth();

  const rows: { name: string; up: boolean }[] = [{ name: 'Web app', up: true }];
  if (!result.reachable) {
    rows.push({ name: 'API', up: false });
  } else {
    rows.push({ name: 'API', up: true });
    for (const [name, detail] of Object.entries(result.health.details)) {
      rows.push({ name: labelFor(name), up: detail.status === 'up' });
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Services</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {rows.map((row) => (
            <li key={row.name} className="flex items-center justify-between py-3">
              <span>{row.name}</span>
              <Badge variant={row.up ? 'secondary' : 'destructive'}>
                {row.up ? 'Operational' : 'Unavailable'}
              </Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function labelFor(key: string): string {
  const labels: Record<string, string> = { database: 'Database', redis: 'Job queue (Redis)' };
  return labels[key] ?? key;
}
