// Simple screen switching with the URL hash, so the browser back button works.
import { useEffect, useState } from 'react';
import { TAB_BAR_SPACE, TabBar, type Tab } from './components/TabBar';
import { Home } from './screens/Home';
import { Placeholder } from './screens/Placeholder';
import { Trends } from './screens/Trends';
import { useDoctorNotes } from './lib/doctorNotes';
import { trendLabel } from './lib/trends';

type Screen = Tab | 'start' | 'prep';
const screens: Screen[] = ['home', 'trends', 'checkins', 'start', 'prep'];

function readHash(): Screen {
  const s = window.location.hash.replace('#/', '') as Screen;
  return screens.includes(s) ? s : 'home';
}

export default function App() {
  const [screen, setScreen] = useState<Screen>(readHash);
  const notes = useDoctorNotes();

  useEffect(() => {
    const onHash = () => {
      setScreen(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (s: Screen) => (window.location.hash = `#/${s}`);
  const back = () => window.history.back();
  const isTab = screen === 'home' || screen === 'trends' || screen === 'checkins';

  return (
    <div style={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <div style={{ flex: 1, paddingBottom: isTab ? TAB_BAR_SPACE : 0 }}>
        {screen === 'home' && <Home onStart={() => go('start')} onPrepNotes={() => go('prep')} />}
        {screen === 'trends' && <Trends onPrepNotes={() => go('prep')} />}
        {screen === 'checkins' && (
          <Placeholder title="Check-ins" body="Everything you've shared, in your own words. Coming next." />
        )}
        {screen === 'start' && (
          <Placeholder
            title="Check-in"
            body="This is where you'll talk or type about your week. Coming soon."
            onBack={back}
          />
        )}
        {screen === 'prep' && (
          <Placeholder
            title="Notes for your appointment"
            body={
              notes.length
                ? `A one-page summary to bring to your doctor. Coming soon. You've added: ${notes.map((c) => trendLabel[c]).join(', ')}.`
                : 'A one-page summary to bring to your doctor. Coming soon.'
            }
            onBack={back}
          />
        )}
      </div>
      {isTab && <TabBar active={screen} onChange={go} />}
    </div>
  );
}
