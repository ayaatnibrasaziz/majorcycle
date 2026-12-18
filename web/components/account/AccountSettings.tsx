'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, Compass, Gift, KeyRound, LifeBuoy, LogOut, User } from 'lucide-react';

import { SupportDialog } from '@/components/SupportDialog';
import { clearStoredRuns } from '@/lib/analysis';
import { requestTour } from '@/lib/tour/store';

/** The rows that open (the other two act straight away). Their ids are the address-bar hash. */
const OPENABLE = ['profile', 'password', 'refer'] as const;
type Openable = (typeof OPENABLE)[number];

function isOpenable(id: string): id is Openable {
  return (OPENABLE as readonly string[]).includes(id);
}

/**
 * The Account page's one list (simplify plan, Stage 4, owner-approved): Profile,
 * Password, Refer a friend, Contact support, Sign out.
 *
 * ⚠️ **The first three are native `<details>`**, so they open with no JavaScript, the
 * browser keeps one open at a time (`name`), and every form stays in the page. From
 * 768px a row opens in place; on a phone the open row becomes the whole screen and its
 * own row turns into a back bar (`globals.css`, "Account → the one list"). Nothing here
 * decides the layout — CSS does — so a phone turned sideways is still one list.
 *
 * ⚠️ **Back closes it, as in an app.** Opening a row from the list adds `#profile` (etc.)
 * to the address as a NEW history entry, so the phone's Back gesture returns to the list
 * rather than leaving the page; switching straight to another row REPLACES that entry,
 * so Back never walks through every row the reader tried. A link to `/account#password`
 * opens that row.
 *
 * Sign out stays a native form POST to /auth/signout, so it works before hydration and
 * with JavaScript off; screener results kept in this browser go with the session, cleared
 * on the button's CLICK (a form with its own submit handler must wait for hydration).
 */
export function AccountSettings({
  profile,
  profileSummary,
  password,
  refer,
  email,
  displayName,
}: {
  profile: ReactNode;
  /** "Alex · Australia" under the Profile row. */
  profileSummary: string;
  /** The password form, or the Google sentence for an account with no password. */
  password: ReactNode;
  refer: ReactNode;
  email: string;
  displayName: string;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  // True while the history entry under the current hash is one WE added, so closing
  // a row can step back over it instead of leaving a dead entry behind.
  const pushed = useRef(false);
  const [supportOpen, setSupportOpen] = useState(false);

  const items = () =>
    Array.from(listRef.current?.querySelectorAll<HTMLDetailsElement>('details[data-account-item]') ?? []);

  // The address bar decides what is open after Back / Forward. On ARRIVAL it may only
  // open a row: a reader on a slow connection can open one natively and start typing
  // before this runs, and closing it under them would hide what they typed.
  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1);
      for (const d of items()) {
        const want = d.id === id;
        if (d.open !== want) d.open = want;
      }
      if (!isOpenable(id)) pushed.current = false;
    };
    const arrive = () => {
      const id = window.location.hash.slice(1);
      const target = isOpenable(id) ? items().find((d) => d.id === id) : undefined;
      if (target && !target.open) target.open = true;
    };
    arrive();
    window.addEventListener('popstate', sync);
    window.addEventListener('hashchange', sync);
    return () => {
      window.removeEventListener('popstate', sync);
      window.removeEventListener('hashchange', sync);
    };
  }, []);

  function onToggle(id: Openable, el: HTMLDetailsElement) {
    const hash = window.location.hash.slice(1);
    const url = window.location.pathname + window.location.search;
    if (el.open) {
      if (hash === id) return; // opened BY the address bar
      if (isOpenable(hash)) {
        window.history.replaceState(window.history.state, '', `${url}#${id}`);
      } else {
        window.history.pushState(window.history.state, '', `${url}#${id}`);
        pushed.current = true;
      }
      // A phone's sub-screen starts at its top, like a new screen.
      if (window.matchMedia('(max-width: 767.98px)').matches) window.scrollTo(0, 0);
      return;
    }
    // Closed. When another row is now open, this one closed because that one opened
    // (one at a time), and the opening side has already settled the address.
    if (hash !== id || items().some((d) => d.open)) return;
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
    } else {
      window.history.replaceState(window.history.state, '', url);
    }
  }

  const row = (id: Openable, icon: ReactNode, title: string, sub: string | null, body: ReactNode) => (
    <li>
      <details
        id={id}
        name="account"
        data-account-item
        className="acct-item"
        onToggle={(e) => onToggle(id, e.currentTarget)}
      >
        <summary className="acct-row">
          <span className="acct-row-back" aria-hidden="true">
            <ChevronLeft className="h-5 w-5" strokeWidth={2} />
          </span>
          <span className="acct-row-icon" aria-hidden="true">
            {icon}
          </span>
          <span className="acct-row-text">
            <span className="acct-row-title">{title}</span>
            {sub && <span className="acct-row-sub">{sub}</span>}
          </span>
          <span className="acct-row-chev" aria-hidden="true">
            <ChevronRight className="h-4 w-4" strokeWidth={2} />
          </span>
        </summary>
        <div className="acct-panel">{body}</div>
      </details>
    </li>
  );

  const iconCls = 'h-[18px] w-[18px]';

  return (
    <section className="card acct-settings" aria-label="Settings">
      <ul ref={listRef} className="acct-list">
        {row('profile', <User className={iconCls} strokeWidth={1.8} />, 'Profile', profileSummary || null, profile)}
        {row('password', <KeyRound className={iconCls} strokeWidth={1.8} />, 'Password', null, password)}
        {row('refer', <Gift className={iconCls} strokeWidth={1.8} />, 'Refer a friend', null, refer)}
        <li>
          <button type="button" className="acct-row" data-tour-row onClick={requestTour}>
            <span className="acct-row-icon" aria-hidden="true">
              <Compass className={iconCls} strokeWidth={1.8} />
            </span>
            <span className="acct-row-text">
              <span className="acct-row-title">
                Take the tour <span className="acct-row-new">New</span>
              </span>
              <span className="acct-row-sub">Three minutes, start to finish</span>
            </span>
            <span className="acct-row-chev" aria-hidden="true">
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="acct-row" onClick={() => setSupportOpen(true)}>
            <span className="acct-row-icon" aria-hidden="true">
              <LifeBuoy className={iconCls} strokeWidth={1.8} />
            </span>
            <span className="acct-row-text">
              <span className="acct-row-title">Contact support</span>
            </span>
            <span className="acct-row-chev" aria-hidden="true">
              <ChevronRight className="h-4 w-4" strokeWidth={2} />
            </span>
          </button>
        </li>
        <li>
          <form action="/auth/signout" method="post">
            {/* The email the old header menu showed, so a shared computer still says
                WHOSE account is open, beside the way out of it. */}
            <button type="submit" className="acct-row" onClick={clearStoredRuns}>
              <span className="acct-row-icon" aria-hidden="true">
                <LogOut className={iconCls} strokeWidth={1.8} />
              </span>
              <span className="acct-row-text">
                <span className="acct-row-title">Sign out</span>
                {email && <span className="acct-row-sub">Signed in as {email}</span>}
              </span>
            </button>
          </form>
        </li>
      </ul>

      <SupportDialog
        open={supportOpen}
        onOpenChange={setSupportOpen}
        defaultName={displayName}
        defaultEmail={email}
      />
    </section>
  );
}
