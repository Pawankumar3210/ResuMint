import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16">
      <div className="motion-stagger max-w-md text-center">
        <p className="mb-3 font-mono text-xs uppercase tracking-[0.3em] text-primary">404</p>
        <h1 className="text-3xl font-semibold tracking-tight text-foreground">
          This page doesn&apos;t exist
        </h1>
        <p className="mt-3 text-sm text-foreground-secondary">
          The page may have moved, or the link may be incomplete. Your saved resumes are safe.
        </p>
        <Link href="/" className="mt-6 inline-flex">
          <Button>Back to Resume Builder</Button>
        </Link>
      </div>
    </main>
  );
}
