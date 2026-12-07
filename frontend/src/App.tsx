// Simple screen switching with the URL hash, so the browser back button works.
import { useEffect, useState } from 'react';
import { TAB_BAR_SPACE, TabBar, type Tab } from './components/TabBar';
import { CheckInDetail } from './screens/CheckInDetail';
import { CheckIns } from './screens/CheckIns';
import { Home } from './screens/Home';
import { Placeholder } from './screens/Placeholder';
import { Trends } from './screens/Trends';
import { PrepNotes } from './screens/PrepNotes';

type Screen = Tab | 'start' | 'prep' | 'checkin';
const screens: Screen[] = ['home', 'trends', 'checkins', 'start', 'prep', 'checkin'];
type Route = { screen: Screen; id: string | null };

/** "#/trends" → trends; "#/checkin/ci_010" → one check-in. */
function readHash(): Route {
  const [s, id] = window.location.hash.replace('#/', '').split('/') as [Screen, string | undefined];
  if (s === 'checkin') return id ? { screen: s, id: decodeURIComponent(id) } : { screen: 'checkins', id: null };
  return { screen: screens.includes(s) ? s : 'home', id: null };
}

export default function App() {
  const [{ screen, id }, setRoute] = useState<Route>(readHash);

  useEffect(() => {
    const onHash = () => {
      setRoute(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (s: Screen) => (window.location.hash = `#/${s}`);
  const openCheckIn = (checkInId: string) => (window.location.hash = `#/checkin/${encodeURIComponent(checkInId)}`);
  const back = () => window.history.back();
  const isTab = screen === 'home' || screen === 'trends' || screen === 'checkins';

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, paddingBottom: isTab ? TAB_BAR_SPACE : 0 }}>
        {screen === 'home' && <Home onStart={() => go('start')} onPrepNotes={() => go('prep')} />}
        {screen === 'trends' && <Trends onPrepNotes={() => go('prep')} />}
        {screen === 'checkins' && <CheckIns onOpen={openCheckIn} />}
        {screen === 'checkin' && id && <CheckInDetail id={id} onBack={back} />}
        {screen === 'start' && (
          <Placeholder
            title="Check-in"
            body="This is where you'll talk or type about your week. Coming soon."
            onBack={back}
          />
        )}
        {screen === 'prep' && <PrepNotes onBack={back} />}
      </div>
      {isTab && <TabBar active={screen} onChange={go} />}
    </div>
  );
}
