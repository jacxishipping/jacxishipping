'use client';

import { useState } from 'react';
import { Calculator } from 'lucide-react';
import Modal from '@/components/design-system/Modal';
import ShipmentCalculator from '@/components/dashboard/ShipmentCalculator';
import { Button, IconButton } from '@/components/design-system';

export default function QuickCalculatorButton({ compact = false }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {compact ? (
        <IconButton
          icon={<Calculator className="h-5 w-5" />}
          ariaLabel="Rate calculator"
          variant="ghost"
          size="md"
          onClick={() => setOpen(true)}
          className="!h-9 !w-9 !text-[var(--text-secondary)] hover:!bg-[rgba(var(--border-rgb),0.4)] hover:!text-[var(--text-primary)]"
        />
      ) : (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setOpen(true)}
          icon={<Calculator className="h-4 w-4" />}
        >
          Rate
        </Button>
      )}

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title="Quick Rate Calculator"
        description="Estimate using current rates"
        size="lg"
      >
        <div className="py-1">
          <ShipmentCalculator />
        </div>
      </Modal>
    </>
  );
}
