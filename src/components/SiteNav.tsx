import Link from "next/link";
import AudioDevicesButton from "./AudioDevicesButton";
import AccountLink from "@/features/account/ui/AccountLink";
import { TunerButton } from "@/features/tuner";
import ThemeSwitcher from "./ThemeSwitcher";
import Icon, { type IconName } from "./Icon";
import MessagesLink from "@/features/messages/ui/MessagesLink";
import Wordmark from "./Wordmark";
import { SpotlightButton } from "@/features/search/Spotlight";
import { NAV_PLACES, isUnder } from "@/lib/appPlaces";
import { isMarketingPath } from "@/lib/publicPaths";
import { VisitorOnly } from "@/features/explore";
import TeacherOnly from "@/features/students/ui/TeacherOnly";

/**
 * `icon`: on a phone the link shows only that icon (named by `label`), so a fourth link fits the row. `foldIcon`: the
 * link keeps its label, except where the labels don't fit a phone (under 380 px in a row that has the Students link,
 * under 340 px in any row), where it shows this icon instead (`nav-fold` in globals.css), so the row fits a 320 px screen.
 */
function NavLink({ href, label, current, icon, foldIcon, tightIcon }: { href: string; label: string; current: boolean; icon?: IconName; foldIcon?: IconName; /** as `foldIcon`, but only under 340 px in a teacher's row of five (`nav-tight` in globals.css) */ tightIcon?: IconName }) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      aria-label={icon || foldIcon || tightIcon ? label : undefined}
      className={`flex flex-1 items-center justify-center whitespace-nowrap rounded-lg px-1.5 py-2 text-sm sm:block sm:flex-none transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 sm:px-3.5 ${current ? "metal-btn bg-sky-500/20 text-sky-100" : "text-slate-400 hover:text-slate-200"}`}
    >
      {icon ? <><Icon name={icon} size={16} className="sm:hidden" /><span className="hidden sm:inline">{label}</span></>
        : foldIcon ? <><Icon name={foldIcon} size={16} className="nav-fold-icon" /><span className="nav-fold-label">{label}</span></>
        : tightIcon ? <><Icon name={tightIcon} size={16} className="nav-tight-icon" /><span className="nav-tight-label">{label}</span></>
        : label}
    </Link>
  );
}

/** The place whose label gives way to an icon when a teacher's four links meet a narrow phone: the longest label, and a page reads as notes. */
const NOTES_HREF = "/teachers/studio?notes=1";

/** The place that shows as its icon when a teacher's five links meet a phone under 340 px. */
const PRACTICE_HREF = "/practice";

/** Five thin lines behind the pill's label, so it reads as a short stave. */
const STAFF = { backgroundImage: "repeating-linear-gradient(to bottom, transparent 0 4px, rgb(125 211 252 / 0.16) 4px 5px)", backgroundSize: "100% 25px", backgroundPosition: "0 4px", backgroundRepeat: "no-repeat" };

/** The way to /demo on the visitor's bar: a pill drawn as a bit of stave with a note on it. On a phone only the note shows. */
function DemoLink({ current }: { current: boolean }) {
  return (
    <Link
      href="/demo"
      aria-label="Demos"
      aria-current={current ? "page" : undefined}
      style={STAFF}
      className={`ml-1 inline-flex items-center gap-1.5 rounded-full border border-l-[3px] px-3 py-1.5 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400 ${current ? "border-sky-300/70 bg-sky-500/25 text-sky-50" : "border-sky-400/40 border-l-sky-300/80 bg-sky-500/10 text-sky-100 hover:border-sky-300/70 hover:bg-sky-500/20"}`}
    >
      <Icon name="music" size={14} className="text-sky-300" /> <span className="hidden sm:inline">Demos</span>
    </Link>
  );
}

/**
 * The attunr top navigation, shared by every page. Every page shows the app's three places (Practice plan, Interactive
 * notes, Practice; on a phone the wordmark and buttons take the first row and the three links the second), so a visitor
 * sees what is inside; without a login they lead to the login page (src/proxy.ts). A page a visitor may read
 * (`isMarketingPath`: the home pages, FAQ, demos, logging in) adds Demos and has the wordmark go home (the switch
 * between the two home pages is at the top of each, and in the footer); on the app's pages the wordmark goes to the
 * plan, and search joins the bar. A visitor who isn't signed in also gets Explore, the tools that open without an account. The tuner button sits left of the style on every page but the tuner page, home pages included;
 * `devices` adds the audio devices button after the style. A signed-in person gets the chat icon (Messages) before their name. A teacher's account (`can("students")`) gets two more links,
 * Students and Booking, after the three (on a phone their icons only; under 380 px Interactive notes is its icon too, so the five fit; under 340 px it is for everyone).
 */
export default function SiteNav({ active, devices = false, themeIntro = false }: { active: string; devices?: boolean; /** the style picker opens by itself on a first visit (the solo musicians home page) */ themeIntro?: boolean }) {
  const visitor = isMarketingPath(active);
  return (
    <nav aria-label="attunr" className="flex flex-wrap items-center gap-1">
      <Link href={visitor ? "/" : "/plan"} aria-label={visitor ? "attunr home" : "attunr: your plan"} className="mr-5 inline rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-sky-400">
        <Wordmark className="text-[1.7rem]" />
      </Link>
      {/* on a phone the app's links take a second row under the wordmark and the buttons: a full-width segmented bar
          whose links share the width equally, so two, three or four sit evenly. On a phone too narrow for the labels
          (under 380 px with a teacher's fourth, under 340 px without), Interactive notes shows as its icon (nav-fold), so
          the row fits at 320 px. Narrower still, the row scrolls sideways (no scrollbar) instead of wrapping a label or
          widening the page; the bar's p-1 leaves room for the focus ring inside the scroll box */}
      <div className="nav-fold order-last mt-2 flex w-full gap-1 overflow-x-auto rounded-xl border border-slate-800/80 bg-slate-950/40 p-1 [scrollbar-width:none] sm:order-none sm:mt-0 sm:w-auto sm:rounded-none sm:border-0 sm:bg-transparent sm:p-0">
        {NAV_PLACES.map((l) => (
          <NavLink key={l.href} href={l.href} label={l.label} current={isUnder(active, l.under)} foldIcon={l.href === NOTES_HREF ? "file-text" : undefined} tightIcon={l.href === PRACTICE_HREF ? "guitar" : undefined} />
        ))}
        {/* a visitor's way to the tools that open without an account (src/lib/publicPaths.ts, OPEN_TOOLS) */}
        <VisitorOnly>
          <NavLink href="/explore" label="Explore" current={isUnder(active, ["/explore"])} />
        </VisitorOnly>
        {/* a teacher's fourth and fifth places, once the account is known to have students */}
        {!visitor && (
          <TeacherOnly>
            <NavLink href="/students" label="Students" icon="graduation-cap" current={isUnder(active, ["/students"])} />
            <NavLink href="/booking" label="Booking" icon="calendar" current={isUnder(active, ["/booking"])} />
          </TeacherOnly>
        )}
      </div>
      {visitor && <DemoLink current={isUnder(active, ["/demo"])} />}
      <span className="ml-auto" />
      {!visitor && <SpotlightButton />}
      {active !== "/tuner" && <TunerButton className="hidden sm:mr-1.5 sm:block" />}
      <ThemeSwitcher autoOpen={themeIntro} />
      {devices && <AudioDevicesButton className="sm:ml-1.5" />}
      <MessagesLink className="sm:ml-1.5" />
      <AccountLink className="sm:ml-1.5" />
    </nav>
  );
}
