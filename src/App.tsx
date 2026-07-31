import { useState } from 'react';
import { Header } from './components/Header';
import { TimingTower } from './components/TimingTower';
import { RaceControlPanel } from './components/RaceControlPanel';
import { VIEWS } from './components/views';

function App() {
  const [currentView, setCurrentView] = useState(VIEWS[0].id);
  const ActiveView = VIEWS.find((v) => v.id === currentView)?.Component ?? VIEWS[0].Component;

  return (
    <div id="app">
      <Header views={VIEWS} currentView={currentView} onViewChange={setCurrentView} />
      <main id="map-area">
        <ActiveView />
      </main>
      <TimingTower />
      <RaceControlPanel />
    </div>
  );
}

export default App;
