'use client';

import React from 'react';
import { AlertTriangle, RotateCcw, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useRouter } from 'next/navigation';

export default function ReportPreviewError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  return (
    <div className="flex flex-col items-center justify-center min-h-[50vh] p-6 text-center">
      <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-500 mb-4">
        <AlertTriangle size={28} />
      </div>
      <h2 className="text-xl font-bold text-brand-text mb-2">Unable to Load Report Preview</h2>
      <p className="text-sm text-brand-muted max-w-md mb-6">
        {error?.message || 'An error occurred while preparing the report preview.'}
      </p>
      <div className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => router.back()} className="inline-flex items-center gap-2">
          <ArrowLeft size={16} /> Go Back
        </Button>
        <Button onClick={() => reset()} className="inline-flex items-center gap-2">
          <RotateCcw size={16} /> Retry
        </Button>
      </div>
    </div>
  );
}
