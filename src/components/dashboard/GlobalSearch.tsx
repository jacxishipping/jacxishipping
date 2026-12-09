'use client';

import { Search } from 'lucide-react';
import { Button } from '@/components/design-system';
import { useCommandPalette } from '@/components/providers/CommandPaletteProvider';


export default function GlobalSearch() {
  const { openCommandPalette } = useCommandPalette();
  const isMac =
    typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);

  const handleOpen = () => {
    if (openCommandPalette) {
      openCommandPalette();
    } else {
      window.dispatchEvent(new CustomEvent('open-global-search'));
    }
  };

  // Neutral trigger: `ghost` keeps it transparent with secondary text and a
  // neutral hover, so it stays a slim header pill instead of a solid-gold
  // primary. The explicit classes keep the original pill look; gold survives
  // only as the focus ring, matching the other header icon buttons.
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleOpen}
      aria-label="Search or run command"
      aria-keyshortcuts="Meta+K Control+K"
      className="!h-auto !px-3 !py-1.5 !rounded-lg !border !border-[var(--border)] !bg-[var(--panel)] !text-[var(--text-secondary)] shadow-sm transition-all cursor-pointer hover:!text-[var(--text-primary)] hover:!bg-[var(--background)] focus-visible:outline-none focus-visible:!border-[var(--accent-gold)] focus-visible:ring-2 focus-visible:ring-[rgba(var(--accent-gold-rgb),0.35)]"
    >
      <Search className="h-4 w-4" />
      <span className="text-sm hidden lg:inline">Search...</span>
      <kbd
        suppressHydrationWarning
        className="hidden lg:inline-flex items-center px-1.5 py-0.5 bg-[var(--panel)] border border-[var(--border)] rounded text-[10px] font-semibold text-[var(--text-secondary)]"
      >
        {isMac ? '⌘K' : 'Ctrl K'}
      </kbd>
    </Button>
  );
}
