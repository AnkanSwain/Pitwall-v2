import { useF1Store } from '../store/f1Store';

export function RaceControlPanel() {
  const messages = useF1Store((s) => s.raceControlMessages);

  return (
    <section id="race-control">
      <div className="panel-header">Race Control</div>
      <div id="rc-messages">
        {messages.map((m, i) => (
          <div className={`rc-msg rc-flag-${m.flag}`} key={i}>
            <span className="rc-time">{m.time}</span>
            <span className="rc-text">{m.message}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
