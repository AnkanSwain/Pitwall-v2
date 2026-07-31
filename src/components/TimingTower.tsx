import { useF1Store } from '../store/f1Store';

function parseGapSecs(gapStr: string | undefined): number | null {
  if (!gapStr) return null;
  const clean = gapStr.replace('+', '').trim();
  if (/L$/i.test(clean)) return null; // lapped — can't compute a meaningful diff
  const val = parseFloat(clean);
  return isNaN(val) ? null : val;
}

export function TimingTower() {
  const drivers = useF1Store((s) => s.drivers);
  const timing = useF1Store((s) => s.timing);
  const stints = useF1Store((s) => s.stints);

  const sorted = Object.values(drivers).sort(
    (a, b) => (timing[a.driverNumber]?.position || 99) - (timing[b.driverNumber]?.position || 99),
  );

  const gapToLeaderSecs: Record<string, number | null> = {};
  for (const driver of sorted) {
    gapToLeaderSecs[driver.driverNumber] = parseGapSecs(timing[driver.driverNumber]?.gap);
  }

  return (
    <aside id="timing-tower">
      <div className="panel-header">Timing Tower</div>
      <div id="timing-rows">
        {sorted.map((driver, i) => {
          const t = timing[driver.driverNumber];
          const s = stints[driver.driverNumber];
          const color = '#' + driver.teamColour;
          const tyre = s?.compound || '-';
          const isLeader = t?.position === 1;

          let gapDisplay = '';
          if (!isLeader) {
            const myGap = gapToLeaderSecs[driver.driverNumber];
            const ahead = sorted[i - 1];
            const aheadGap = ahead ? gapToLeaderSecs[ahead.driverNumber] : null;
            if (myGap != null && aheadGap != null) {
              gapDisplay = '+' + (myGap - aheadGap).toFixed(3);
            } else if (t?.gap) {
              gapDisplay = '+' + t.gap.replace('+', '');
            }
          }

          let lapTimeText: string;
          let lapTimeClass = '';
          if (t?.inPit) {
            lapTimeText = 'IN PIT';
            lapTimeClass = 'dim';
          } else if (t?.pitOut) {
            lapTimeText = 'OUT LAP';
            lapTimeClass = 'out';
          } else if (!t?.bestTime && !t?.lapTime) {
            lapTimeText = 'NO TIME';
            lapTimeClass = 'none';
          } else {
            lapTimeText = t?.lapTime || '';
          }

          return (
            <div className="timing-row" key={driver.driverNumber}>
              <div className="t-pos">{t?.position ?? ''}</div>
              <div className="t-num" style={{ background: color + '22', color, border: `1px solid ${color}44` }}>
                {driver.driverNumber}
              </div>
              <div className="t-name">{driver.nameAcronym}</div>
              <div className={`t-laptime${lapTimeClass ? ' ' + lapTimeClass : ''}`}>{lapTimeText}</div>
              <div className="t-gap">{gapDisplay}</div>
              <div className={`t-tyre tyre-${tyre}`}>{tyre}</div>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
