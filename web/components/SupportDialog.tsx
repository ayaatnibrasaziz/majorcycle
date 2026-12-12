'use client';

import { LifeBuoy } from 'lucide-react';

import { Dialog, DialogSheetContent, DialogSheetHeader } from '@/components/ui/dialog';
import { ContactForm } from '@/app/(public)/contact/ContactForm';

/**
 * Contact support without leaving the page (F3 Step 10, owner-requested).
 *
 * A dispute-locked reader is already disoriented — their paid features stopped
 * working. Sending them to the public /contact page compounds it: they lose the app
 * shell, the page looks signed-out, and they have to retype details we already hold.
 * This is the same in-place treatment as UpgradeDialog and the Methodology modal (the
 * shared overlay supplies the blurred backdrop), so Escape returns them exactly where
 * they were.
 *
 * The form is the SAME component and the same server action as /contact — one
 * implementation of validation, the honeypot and the branded email.
 */
export function SupportDialog({
  open,
  onOpenChange,
  defaultName = '',
  defaultEmail = '',
  /** Shown above the form — lets the caller name the situation (e.g. a dispute hold). */
  description = 'Tell us what’s going on and we’ll reply by email.',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultName?: string;
  defaultEmail?: string;
  description?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A sheet from the bottom on a phone, centred from 768px (simplify plan, Stage 4). */}
      <DialogSheetContent data-support-dialog>
        <DialogSheetHeader
          icon={
            <LifeBuoy
              className="h-[18px] w-[18px] flex-shrink-0 text-[var(--brand-mid)]"
              strokeWidth={2}
              aria-hidden="true"
            />
          }
          title="Contact support"
          description={description}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-[18px] py-4">
          <ContactForm defaultName={defaultName} defaultEmail={defaultEmail} />
        </div>
      </DialogSheetContent>
    </Dialog>
  );
}
