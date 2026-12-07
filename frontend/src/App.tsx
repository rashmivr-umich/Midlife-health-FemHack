// Simple screen switching with the URL hash, so the browser back button works.
// Her app: #/home, #/trends, #/checkins, #/profile (tabs), plus detail screens.
import { useEffect, useState, type ReactNode } from 'react';
import { TAB_BAR_SPACE, TabBar, type Tab } from './components/TabBar';
import { CheckInDetail } from './screens/CheckInDetail';
import { CheckIns } from './screens/CheckIns';
import { CircleMember } from './screens/CircleMember';
import { Home } from './screens/Home';
import { InviteFlow } from './screens/InviteFlow';
import { Placeholder } from './screens/Placeholder';
import { PrepNotes } from './screens/PrepNotes';
import { Profile } from './screens/Profile';
import { Trends } from './screens/Trends';

const tabs: Tab[] = ['home', 'trends', 'checkins', 'profile'];

/** The hash split into parts: "#/profile/circle/sup_sam" → ["profile", "circle", "sup_sam"]. */
function readPath(): string[] {
  return window.location.hash
    .replace(/^#\/?/, '')
    .split('/')
    .filter(Boolean)
    .map((p) => decodeURIComponent(p));
}

export default function App() {
  const [path, setPath] = useState<string[]>(readPath);

  useEffect(() => {
    const onHash = () => {
      setPath(readPath());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (...parts: string[]) => (window.location.hash = `#/${parts.map(encodeURIComponent).join('/')}`);
  const back = () => window.history.back();

  const [first = 'home', second, third, fourth] = path;
  const tab = (tabs.includes(first as Tab) ? first : 'home') as Tab;

  // Detail screens (no tab bar)
  let detail: ReactNode = null;
  if (first === 'checkin' && second) detail = <CheckInDetail id={second} onBack={back} />;
  else if (first === 'start')
    detail = <Placeholder title="Check-in" body="This is where you'll talk or type about your week. Coming soon." onBack={back} />;
  else if (first === 'prep') detail = <PrepNotes onBack={back} />;
  else if (first === 'profile' && second === 'circle' && third && fourth === 'preview')
    detail = <Placeholder title="Preview" body="What they see. Coming in the next step." onBack={back} />;
  else if (first === 'profile' && second === 'circle' && third)
    detail = (
      <CircleMember
        id={third}
        onBack={back}
        onPreview={() => go('profile', 'circle', third, 'preview')}
        onRemoved={() => window.location.replace('#/profile')}
      />
    );
  else if (first === 'profile' && second === 'invite')
    detail = (
      <InviteFlow
        onExit={back}
        onDone={(id) => window.location.replace(`#/profile/circle/${encodeURIComponent(id)}`)}
      />
    );
  else if (first === 'profile' && second === 'noticed')
    detail = <Placeholder title="Noticed by your circle" body="Coming in a later step." onBack={back} />;

  // Tab screens (anything else falls back to Home)
  const tabScreen: Record<Tab, () => ReactNode> = {
    home: () => <Home onStart={() => go('start')} onPrepNotes={() => go('prep')} />,
    trends: () => <Trends onPrepNotes={() => go('prep')} />,
    checkins: () => <CheckIns onOpen={(id) => go('checkin', id)} />,
    profile: () => (
      <Profile
        onOpenPerson={(id) => go('profile', 'circle', id)}
        onInvite={() => go('profile', 'invite')}
        onNoticed={() => go('profile', 'noticed')}
      />
    ),
  };
  const isTab = detail === null;
  const screen = detail ?? tabScreen[tab]();

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, paddingBottom: isTab ? TAB_BAR_SPACE : 0 }}>{screen}</div>
      {isTab && <TabBar active={tab} onChange={(t) => go(t)} />}
    </div>
  );
}
