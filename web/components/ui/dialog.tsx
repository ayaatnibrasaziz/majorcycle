'use client';

import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogPortal = DialogPrimitive.Portal;
export const DialogClose = DialogPrimitive.Close;

export const DialogOverlay = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-[200] bg-black/50 backdrop-blur-sm',
      'data-[state=open]:animate-in data-[state=closed]:animate-out',
      'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
      className
    )}
    {...props}
  />
));
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName;

/**
 * ⚠️ RESTORE FOCUS TO WHATEVER OPENED THE DIALOG — audit 5A-112.
 *
 * Radix restores focus on close to `context.triggerRef.current`, which is set by
 * `<DialogTrigger>`. **Not one dialog in this app uses `DialogTrigger`** — every one is
 * controlled by external state (`open` / `onOpenChange`) and opened by an ordinary
 * button somewhere else in the tree. So that ref is null for all eight consumers, Radix
 * has nothing to focus, and focus falls to `<body>`.
 *
 * Measured on production: open the upgrade dialog from "Download Report", dismiss with
 * Escape or "Not now", and `document.activeElement` is BODY three seconds later — with
 * the trigger button still in the DOM, same node, so it was not an unmount. A keyboard
 * user is dropped at the top of the document and has to tab the whole sidebar and
 * header to get back to where they were, on the paywall-conversion surface.
 *
 * The opener is captured in `onOpenAutoFocus`, which Radix fires as the content mounts
 * and before it moves focus inside — so `document.activeElement` is still the reader's
 * last position. Not an effect (Radix's FocusScope has already moved focus by then) and
 * not the render body (reading a ref there is impure, and the React Compiler lint says
 * so — it caught the first version of this fix).
 *
 * ⚠️ What is NOT wrong here, checked before changing anything: `aria-modal` is absent,
 * and that is correct. Radix marks every sibling of the content `aria-hidden="true"`
 * instead — verified on the live page, where the app root carries it while the dialog
 * is open. Hiding the rest of the document is the stronger of the two mechanisms, and
 * an earlier reading of this as a second defect was wrong.
 *
 * ⚠️ **A HOOK, because there are two kinds of content** — the centred modal below and
 * `DialogSheetContent`, which slides up from the bottom on a phone (simplify plan). Two copies of this handler pair is exactly 11c: close enough to read
 * together, far enough apart to drift, and the drift would be silent because focus
 * landing on `<body>` looks like nothing at all. One implementation, two consumers.
 */
/**
 * Which control opened each pop-up that is still on the page. Needed for ONE case: a
 * pop-up opened from a row inside ANOTHER pop-up that closes as it opens (the stock
 * page's phone ⋯ sheet opening Methodology or the report lock). That row is removed with
 * its sheet, so returning focus to it would leave a keyboard reader at the top of the
 * document; the sheet's own opener (the ⋯ button) is where they came from.
 */
const OPENERS = new WeakMap<Element, HTMLElement>();
/** Where the last pop-up to close sent focus, and when: the sheet may be gone already. */
let lastReturn: { el: HTMLElement; at: number } | null = null;

function useOpenerFocusRestore() {
  const openerRef = React.useRef<HTMLElement | null>(null);
  const openedAtRef = React.useRef(0);
  return {
    /** Called as the content mounts, BEFORE Radix moves focus inside. */
    captureOpener: (event?: Event) => {
      const active = document.activeElement;
      let opener = active instanceof HTMLElement && active !== document.body ? active : null;
      // The row that opened this one may sit in a pop-up that is closing, or (measured
      // in Chromium) focus may already have left it for <body>: either way, return to
      // whatever opened that closing pop-up.
      const host =
        opener?.closest('[role="dialog"][data-state="closed"]') ??
        (opener ? null : document.querySelector('[role="dialog"][data-state="closed"]'));
      if (host) opener = OPENERS.get(host) ?? opener;
      openerRef.current = opener;
      openedAtRef.current = Date.now();
      const content = event?.target;
      if (opener && content instanceof Element) OPENERS.set(content, opener);
    },
    restoreOpener: (event: Event) => {
      // No opener on the page when this one opened: the closing pop-up's focus return
      // runs on Radix's timer AFTER this one mounts and the sheet's animation can take
      // longer still, so ask now where that pop-up sent focus (the ⋯ button) — any
      // return made since this one opened, or within a moment before it.
      const fallback =
        lastReturn && lastReturn.at >= openedAtRef.current - 1000 ? lastReturn.el : null;
      const opener = openerRef.current ?? fallback;
      // Only take over when the consumer has not, and only when the opener is still
      // on the page — a stale node would send focus nowhere, which is the bug.
      if (!event.defaultPrevented && opener && document.body.contains(opener)) {
        event.preventDefault();
        opener.focus();
        lastReturn = { el: opener, at: Date.now() };
      }
    },
  };
}

export const DialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    hideClose?: boolean;
  }
>(({ className, children, hideClose, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  /**
   * Focus restoration lives in `useOpenerFocusRestore` above — read the note there
   * before changing anything here.
   */
  const { captureOpener, restoreOpener } = useOpenerFocusRestore();

  return (
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      onOpenAutoFocus={(event) => {
        // Capture FIRST: a consumer that moves focus itself (the Results map focuses
        // its own content) would otherwise be recorded as the opener, and closing
        // would return focus to a node that has just been removed.
        captureOpener(event);
        onOpenAutoFocus?.(event);
      }}
      onCloseAutoFocus={(event) => {
        onCloseAutoFocus?.(event);
        restoreOpener(event);
      }}
      className={cn(
        'fixed left-1/2 top-1/2 z-[200] -translate-x-1/2 -translate-y-1/2',
        'w-full max-w-lg max-h-[90vh] overflow-y-auto',
        'bg-[var(--bg-surface)] border border-[var(--border)] rounded-[var(--radius)] shadow-[var(--shadow-lg)]',
        'data-[state=open]:animate-in data-[state=closed]:animate-out',
        'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        'data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
        'data-[state=closed]:slide-out-to-left-1/2 data-[state=closed]:slide-out-to-top-[48%]',
        'data-[state=open]:slide-in-from-left-1/2 data-[state=open]:slide-in-from-top-[48%]',
        className
      )}
      {...props}
    >
      {children}
      {!hideClose && (
        <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm text-[var(--text-muted)] opacity-70 hover:opacity-100 transition-opacity focus-visible:outline-2 focus-visible:outline-[var(--brand-bright)]">
          <X className="h-4 w-4" />
          <span className="sr-only">Close</span>
        </DialogPrimitive.Close>
      )}
    </DialogPrimitive.Content>
  </DialogPortal>
  );
});
DialogContent.displayName = DialogPrimitive.Content.displayName;

/** The sheet's box, without its movement: also the welcome window's, which is part of the
 *  page rather than a pop-up over it (components/OnboardingModal.tsx). */
export const SHEET_BOX_CLASS = [
  'fixed z-[200] flex flex-col overflow-hidden bg-[var(--bg-surface)] shadow-[var(--shadow-lg)]',
  // Phone: the full width, from the bottom edge, never taller than 92% of the
  // screen so a strip of the page shows above it and says what it covers. The
  // room under its last line is a spacer in globals.css ([data-dialog-sheet]).
  'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[var(--radius)] border-t border-[var(--border)]',
  // 768px and up: centred, as every other pop-up.
  'min-[768px]:inset-x-auto min-[768px]:bottom-auto min-[768px]:left-1/2 min-[768px]:top-1/2',
  'min-[768px]:-translate-x-1/2 min-[768px]:-translate-y-1/2',
  'min-[768px]:w-[min(480px,calc(100vw-2rem))] min-[768px]:max-h-[85vh]',
  'min-[768px]:rounded-[var(--radius)] min-[768px]:border',
].join(' ');

/**
 * The same dialog as a **sheet from the bottom on a phone**, centred from 768px
 * (simplify plan, Stage 7: "phone pop-ups slide up from the bottom; tablet and desktop
 * are centred").
 *
 * ⚠️ **One component for both shapes**, switched by CSS at the shell's breakpoint
 * (`lib/shell.ts`), rather than two components chosen in JavaScript: a pop-up opened on
 * a phone and rotated to landscape stays one dialog with one focus trap, and the server
 * render cannot pick the wrong one.
 *
 * ⚠️ It shares `useOpenerFocusRestore` with `DialogContent` — one focus-return rule,
 * two consumers (11c). It replaces the left-edge drawer the phone shell used to open,
 * which the three-tab bar made unnecessary.
 *
 * A pop-up adopts it by swapping `DialogContent` for this; its children are unchanged.
 * The ✕ is drawn here, top right, as in `DialogContent`.
 */
export const DialogSheetContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & {
    hideClose?: boolean;
  }
>(({ className, children, hideClose, onOpenAutoFocus, onCloseAutoFocus, ...props }, ref) => {
  const { captureOpener, restoreOpener } = useOpenerFocusRestore();

  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        data-dialog-sheet
        onOpenAutoFocus={(event) => {
          captureOpener(event); // first — see the note in DialogContent
          onOpenAutoFocus?.(event);
        }}
        onCloseAutoFocus={(event) => {
          onCloseAutoFocus?.(event);
          restoreOpener(event);
        }}
        className={cn(
          SHEET_BOX_CLASS,
          'data-[state=open]:animate-in data-[state=closed]:animate-out',
          'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
          'data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
          'min-[768px]:data-[state=closed]:slide-out-to-bottom-0 min-[768px]:data-[state=open]:slide-in-from-bottom-0',
          'min-[768px]:data-[state=closed]:zoom-out-95 min-[768px]:data-[state=open]:zoom-in-95',
          className
        )}
        {...props}
      >
        {children}
        {!hideClose && (
          <DialogPrimitive.Close className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--brand-bright)]">
            <X className="h-[18px] w-[18px]" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});
DialogSheetContent.displayName = 'DialogSheetContent';

/** The two bands every explaining pop-up shares — also the tour's own windows, which are
 *  not Radix dialogs (components/tour/Panels.tsx). */
export const SHEET_HEADER_CLASS =
  'flex flex-shrink-0 flex-col gap-1 rounded-t-[var(--radius)] border-b border-[var(--border)] bg-gradient-to-br from-[#FAFBFC] to-[#F4F7FB] py-4 pl-[18px] pr-14';
export const SHEET_FINE_CLASS =
  'flex-shrink-0 border-t border-[var(--border)] bg-[var(--bg-stripe)] px-[18px] py-2.5 text-center text-[11px] leading-relaxed text-[var(--text-muted)]';

/**
 * The head of a pop-up that explains or sells (simplify plan, Stage 4): the tinted
 * band, an icon beside a 16px title, one sentence under it, and room on the right for
 * the ✕ that `DialogSheetContent` draws. The lock, trial, support and delete pop-ups
 * all use it, so they cannot drift apart (11c).
 */
export function DialogSheetHeader({
  icon,
  title,
  description,
  className,
}: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      data-sheet-header
      className={cn(
        SHEET_HEADER_CLASS,
        className
      )}
    >
      <DialogTitle className="flex items-center gap-2 text-[16px]">
        {icon}
        {title}
      </DialogTitle>
      {description != null && (
        <DialogDescription className="text-[12px] leading-relaxed text-[var(--text-secondary)]">
          {description}
        </DialogDescription>
      )}
    </div>
  );
}

/** The grey fine-print strip at the foot of a pop-up (prices, "not financial advice"). */
export function DialogSheetFine({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      data-sheet-fine
      className={cn(
        SHEET_FINE_CLASS,
        className
      )}
      {...props}
    />
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex flex-col gap-1 p-5 border-b border-[var(--border)]', className)}
      {...props}
    />
  );
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('flex items-center justify-end gap-3 p-5 border-t border-[var(--border)]', className)}
      {...props}
    />
  );
}

export function DialogTitle({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn('text-[15px] font-bold text-[var(--text-primary)] tracking-tight', className)}
      {...props}
    />
  );
}

export function DialogDescription({
  className,
  ...props
}: React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      className={cn('text-[12px] text-[var(--text-muted)] leading-relaxed', className)}
      {...props}
    />
  );
}
