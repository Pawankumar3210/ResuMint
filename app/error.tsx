"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="motion-stagger max-w-md text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-error/15 text-error">
          <AlertTriangle size={24} />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          Something went wrong
        </h1>
        <p className="mt-3 text-sm text-foreground-secondary">
          The editor hit an unexpected problem. Your saved resumes are still on this device.
        </p>
        <Button className="mt-6" onClick={reset}>
          Try Again
        </Button>
      </div>
    </main>
  );
}
