/**
 * Marks the test site on every tipper-facing screen, so nobody mistakes it for the live app: a small amber dot and "Test" in the corner.
 * It is quiet on purpose (a full-width bar is an eyesore in a demo), but it is always there and a screen reader hears the full meaning.
 */
export function TestSiteStrip({ className = '', meaning = 'Test site, not the live app' }: { className?: string; meaning?: string }) {
  return (
    <div
      role="note"
      aria-label={meaning}
      title={meaning}
      className={`flex flex-none items-center gap-1.5 rounded-full bg-black/25 py-0.5 pl-2 pr-2.5 text-xs font-bold text-white ${className}`}
    >
      <span aria-hidden className="h-2.5 w-2.5 rounded-full bg-amber-300 shadow-[0_0_6px_rgba(252,211,77,0.8)]" />
      <span aria-hidden>Test</span>
    </div>
  )
}
