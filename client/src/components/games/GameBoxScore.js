import PropTypes from 'prop-types';

const HIT_OUTCOMES = new Set(['single', 'double', 'triple', 'home_run']);
const AB_OUTCOMES = new Set([
  'single', 'double', 'triple', 'home_run',
  'strikeout', 'out', 'fielders_choice',
]);

function aggregateBatters(pas) {
  const map = new Map();
  pas.forEach((pa) => {
    if (!pa.batter?.id) return;
    const { id } = pa.batter;
    if (!map.has(id)) {
      map.set(id, {
        player: pa.batter,
        AB: 0,
        R: 0,
        H: 0,
        RBI: 0,
        BB: 0,
        K: 0,
        HR: 0,
      });
    }
    const row = map.get(id);
    if (AB_OUTCOMES.has(pa.outcome)) row.AB += 1;
    if (HIT_OUTCOMES.has(pa.outcome)) row.H += 1;
    if (pa.outcome === 'home_run') row.HR += 1;
    if (pa.outcome === 'walk') row.BB += 1;
    if (pa.outcome === 'strikeout') row.K += 1;
    row.RBI += pa.rbi || 0;
    // Round 1 simplification: only count the batter's own runs (HR self-score
    // and any in PA `runsScored` attributed back to the batter). True R needs
    // the PA-level runner attribution that comes in Round 3.
    if (pa.outcome === 'home_run') row.R += 1;
  });
  return Array.from(map.values()).sort((a, b) => (b.AB + b.BB) - (a.AB + a.BB));
}

function aggregatePitchers(pas) {
  const map = new Map();
  pas.forEach((pa) => {
    if (!pa.pitcher?.id) return;
    const { id } = pa.pitcher;
    if (!map.has(id)) {
      map.set(id, {
        player: pa.pitcher,
        outs: 0,
        H: 0,
        R: 0,
        BB: 0,
        K: 0,
        HR: 0,
      });
    }
    const row = map.get(id);
    if (pa.outcome === 'strikeout') {
      row.K += 1;
      row.outs += 1;
    } else if (pa.outcome === 'out' || pa.outcome === 'sacrifice_fly' || pa.outcome === 'fielders_choice') {
      row.outs += 1;
    }
    if (HIT_OUTCOMES.has(pa.outcome)) row.H += 1;
    if (pa.outcome === 'home_run') row.HR += 1;
    if (pa.outcome === 'walk') row.BB += 1;
    row.R += pa.runsScored || 0;
  });
  return Array.from(map.values()).sort((a, b) => b.outs - a.outs);
}

function avg(h, ab) {
  if (!ab) return '.000';
  const v = h / ab;
  return v.toFixed(3).replace(/^0/, '');
}

function ip(outs) {
  const whole = Math.floor(outs / 3);
  const remainder = outs % 3;
  return `${whole}.${remainder}`;
}

function BattingTable({ rows }) {
  if (rows.length === 0) {
    return <p className="text-xs text-gray-400 italic">No at-bats yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-2 py-1 text-left">Player</th>
            <th className="px-2 py-1 text-right">AB</th>
            <th className="px-2 py-1 text-right">R</th>
            <th className="px-2 py-1 text-right">H</th>
            <th className="px-2 py-1 text-right">HR</th>
            <th className="px-2 py-1 text-right">RBI</th>
            <th className="px-2 py-1 text-right">BB</th>
            <th className="px-2 py-1 text-right">K</th>
            <th className="px-2 py-1 text-right">AVG</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row) => (
            <tr key={row.player.id}>
              <td className="px-2 py-1">{row.player.name || row.player.email}</td>
              <td className="px-2 py-1 text-right font-mono">{row.AB}</td>
              <td className="px-2 py-1 text-right font-mono">{row.R}</td>
              <td className="px-2 py-1 text-right font-mono">{row.H}</td>
              <td className="px-2 py-1 text-right font-mono">{row.HR}</td>
              <td className="px-2 py-1 text-right font-mono">{row.RBI}</td>
              <td className="px-2 py-1 text-right font-mono">{row.BB}</td>
              <td className="px-2 py-1 text-right font-mono">{row.K}</td>
              <td className="px-2 py-1 text-right font-mono">{avg(row.H, row.AB)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

BattingTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.shape({
    player: PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string,
      email: PropTypes.string,
    }).isRequired,
  })).isRequired,
};

function PitchingTable({ rows }) {
  if (rows.length === 0) {
    return <p className="text-xs text-gray-400 italic">No pitchers yet.</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-xs">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-2 py-1 text-left">Player</th>
            <th className="px-2 py-1 text-right">IP</th>
            <th className="px-2 py-1 text-right">H</th>
            <th className="px-2 py-1 text-right">R</th>
            <th className="px-2 py-1 text-right">HR</th>
            <th className="px-2 py-1 text-right">BB</th>
            <th className="px-2 py-1 text-right">K</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {rows.map((row) => (
            <tr key={row.player.id}>
              <td className="px-2 py-1">{row.player.name || row.player.email}</td>
              <td className="px-2 py-1 text-right font-mono">{ip(row.outs)}</td>
              <td className="px-2 py-1 text-right font-mono">{row.H}</td>
              <td className="px-2 py-1 text-right font-mono">{row.R}</td>
              <td className="px-2 py-1 text-right font-mono">{row.HR}</td>
              <td className="px-2 py-1 text-right font-mono">{row.BB}</td>
              <td className="px-2 py-1 text-right font-mono">{row.K}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

PitchingTable.propTypes = {
  rows: PropTypes.arrayOf(PropTypes.shape({
    player: PropTypes.shape({
      id: PropTypes.string.isRequired,
      name: PropTypes.string,
      email: PropTypes.string,
    }).isRequired,
  })).isRequired,
};

function TeamSection({
  label, teamName, battingPAs, pitchingPAs,
}) {
  return (
    <div>
      <div className="flex items-baseline gap-2 mb-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500">{label}</span>
        <h3 className="text-sm font-extrabold text-cwl-navy">{teamName || '—'}</h3>
      </div>
      <h4 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-1">Batting</h4>
      <BattingTable rows={aggregateBatters(battingPAs)} />
      <h4 className="mt-4 text-xs font-bold uppercase tracking-wider text-cwl-navy mb-1">Pitching</h4>
      <PitchingTable rows={aggregatePitchers(pitchingPAs)} />
    </div>
  );
}

TeamSection.propTypes = {
  label: PropTypes.string.isRequired,
  teamName: PropTypes.string,
  battingPAs: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  pitchingPAs: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
};

TeamSection.defaultProps = { teamName: '' };

function halfPretty(half, inning) {
  const prefix = half === 'top' ? 'Top' : 'Bot';
  return `${prefix} ${inning}`;
}

function teamLabel(sub, game) {
  if (sub.side === 'home') return game?.homeTeam?.abbreviation || 'Home';
  if (sub.side === 'away') return game?.awayTeam?.abbreviation || 'Away';
  return '';
}

function subSentence(sub) {
  const inName = sub.playerIn?.name || sub.playerIn?.email || 'A player';
  const outName = sub.playerOut?.name || sub.playerOut?.email || 'a player';
  if (sub.type === 'in') return `${inName} entered the game`;
  if (sub.type === 'out') return `${outName} left the game`;
  if (sub.type === 'swap') return `${inName} subbed in for ${outName}`;
  return '';
}

function SubstitutionsSection({ subs, game }) {
  if (!subs || subs.length === 0) return null;
  const sorted = subs.slice().sort((a, b) => (
    new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime()
  ));
  return (
    <div className="mt-6 pt-4 border-t border-gray-200">
      <h4 className="text-xs font-bold uppercase tracking-wider text-cwl-navy mb-2">
        Substitutions
      </h4>
      <ul className="space-y-1 text-sm">
        {sorted.map((sub) => (
          <li key={sub.id} className="flex items-baseline gap-2">
            <span className="font-mono text-xs text-gray-500 w-14 shrink-0">
              {halfPretty(sub.half, sub.inning)}
            </span>
            <span className="font-mono text-[11px] uppercase tracking-wider text-gray-500 w-10 shrink-0">
              {teamLabel(sub, game)}
            </span>
            <span className="text-gray-800">{subSentence(sub)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

SubstitutionsSection.propTypes = {
  subs: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    type: PropTypes.string,
  })).isRequired,
  game: PropTypes.shape({
    homeTeam: PropTypes.shape({ abbreviation: PropTypes.string }),
    awayTeam: PropTypes.shape({ abbreviation: PropTypes.string }),
  }),
};

SubstitutionsSection.defaultProps = { game: null };

function GameBoxScore({ game, pas, subs }) {
  // pa.half === 'top' → away is batting, home is pitching.
  // pa.half === 'bottom' → home is batting, away is pitching.
  const awayBatting = pas.filter((pa) => pa.half === 'top');
  const homeBatting = pas.filter((pa) => pa.half === 'bottom');

  return (
    <div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <TeamSection
          label="Away"
          teamName={game?.awayTeam?.name}
          battingPAs={awayBatting}
          pitchingPAs={homeBatting}
        />
        <TeamSection
          label="Home"
          teamName={game?.homeTeam?.name}
          battingPAs={homeBatting}
          pitchingPAs={awayBatting}
        />
      </div>
      <SubstitutionsSection subs={subs} game={game} />
    </div>
  );
}

GameBoxScore.propTypes = {
  game: PropTypes.shape({
    homeTeam: PropTypes.shape({ name: PropTypes.string }),
    awayTeam: PropTypes.shape({ name: PropTypes.string }),
  }),
  pas: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  subs: PropTypes.arrayOf(PropTypes.shape({})),
};

GameBoxScore.defaultProps = { game: null, subs: [] };

export default GameBoxScore;
