import { useF1Store } from '../store/f1Store';
import { WORKER_URL } from '../config';
import type { ViewDef } from './views';

const STATUS_TEXT: Record<string, string> = {
  disconnected: 'Not connected',
  connecting: 'Negotiating…',
  connected: 'Live',
  error: 'Connection error',
};

interface HeaderProps {
  views: ViewDef[];
  currentView: string;
  onViewChange: (id: string) => void;
}

export function Header({ views, currentView, onViewChange }: HeaderProps) {
  const connectionStatus = useF1Store((s) => s.connectionStatus);
  const sessionInfo = useF1Store((s) => s.sessionInfo);
  const lapCount = useF1Store((s) => s.lapCount);
  const trackStatus = useF1Store((s) => s.trackStatus);
  const connect = useF1Store((s) => s.connect);
  const disconnect = useF1Store((s) => s.disconnect);

  const connected = connectionStatus === 'connected';
  const connecting = connectionStatus === 'connecting';

  function handleConnectClick() {
    if (connectionStatus === 'disconnected' || connectionStatus === 'error') connect(WORKER_URL);
    else disconnect();
  }

  return (
    <header id="header">
      <div className="logo">
        <div className="logo-bar" />
        <div className="logo-text">
          F1 <span>LIVE</span>
        </div>
      </div>

      <div id="session-info">
        <div id="live-badge" className={`session-badge${sessionInfo ? ' live' : ''}`}>
          {sessionInfo ? 'Live' : 'Offline'}
        </div>
        <div id="session-name">{sessionInfo?.name || '—'}</div>
        <div id="lap-counter">
          {lapCount ? (lapCount.total ? `LAP ${lapCount.current}/${lapCount.total}` : `LAP ${lapCount.current}`) : ''}
        </div>
      </div>

      <div className="view-toggle">
        {views.map((v) => (
          <button
            key={v.id}
            type="button"
            className={`view-btn${v.id === currentView ? ' active' : ''}`}
            onClick={() => onViewChange(v.id)}
          >
            {v.label}
          </button>
        ))}
      </div>

      <div id="track-status-badge" className={trackStatus.className}>
        {trackStatus.label}
      </div>

      <div id="status-dot" className={connectionStatus === 'disconnected' ? '' : connectionStatus} />
      <div id="status-text">{STATUS_TEXT[connectionStatus]}</div>

      <button
        id="connect-btn"
        type="button"
        className={connected ? 'connected' : ''}
        disabled={connecting}
        onClick={handleConnectClick}
      >
        {connecting ? 'Connecting…' : connected ? 'Disconnect' : 'Connect'}
      </button>
    </header>
  );
}
