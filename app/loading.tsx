export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center px-6 py-16" aria-busy="true">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto mb-5 h-12 w-12 animate-pulse rounded-2xl bg-primary/20" />
        <div className="mx-auto mb-3 h-4 w-48 animate-pulse rounded-full bg-muted" />
        <div className="mx-auto h-3 w-64 animate-pulse rounded-full bg-muted/70" />
        <span className="sr-only">Loading ResuMint</span>
      </div>
    </main>
  );
}
