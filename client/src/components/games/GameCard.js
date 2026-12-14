import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import NewsAvatar from '../news/NewsAvatar';
import BasesDiamond from './BasesDiamond';
import OutsDots from './OutsDots';
import { halfInningLabel, defaultLiveState } from './baseball';

function gameTimeLabel(d) {
  if (!d) return '';
  return new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

function TopRow({ game }) {
  if (game.status === 'in_progress') {
    const ls = game.liveState || defaultLiveState();
    return (
      <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-cwl-navy">
        <span>{halfInningLabel(ls)}</span>
        <span className="flex items-center gap-2">
          <BasesDiamond
            first={ls.bases?.first}
            second={ls.bases?.second}
            third={ls.bases?.third}
          />
          <OutsDots outs={ls.outs} />
        </span>
      </div>
    );
  }
  if (game.status === 'final') {
    return (
      <div className="text-xs font-bold uppercase tracking-wider text-gray-700">Final</div>
    );
  }
  if (game.status === 'postponed') {
    return (
      <div className="text-xs font-bold uppercase tracking-wider text-yellow-600">Postponed</div>
    );
  }
  if (game.status === 'cancelled') {
    return (
      <div className="text-xs font-bold uppercase tracking-wider text-gray-400">Cancelled</div>
    );
  }
  return (
    <div className="text-xs font-bold uppercase tracking-wider text-gray-500">
      {gameTimeLabel(game.date)}
    </div>
  );
}

TopRow.propTypes = {
  game: PropTypes.shape({
    status: PropTypes.string,
    date: PropTypes.string,
    liveState: PropTypes.shape({
      bases: PropTypes.shape({
        first: PropTypes.bool,
        second: PropTypes.bool,
        third: PropTypes.bool,
      }),
      outs: PropTypes.number,
    }),
  }).isRequired,
};

function TeamRow({
  team, score, dim, showScore,
}) {
  return (
    <div className={`flex items-center gap-2 ${dim ? 'text-gray-500' : 'text-gray-900'}`}>
      <NewsAvatar team={team} size="sm" />
      <span className="font-semibold flex-1 truncate">
        {team?.name || team?.abbreviation || '—'}
      </span>
      {showScore && (
        <span className="font-mono font-bold tabular-nums">{score ?? 0}</span>
      )}
    </div>
  );
}

TeamRow.propTypes = {
  team: PropTypes.shape({
    abbreviation: PropTypes.string,
    name: PropTypes.string,
  }),
  score: PropTypes.number,
  dim: PropTypes.bool,
  showScore: PropTypes.bool.isRequired,
};

TeamRow.defaultProps = {
  team: null,
  score: 0,
  dim: false,
};

function GameCard({ game }) {
  const showScore = game.status === 'final' || game.status === 'in_progress';
  let winner = null;
  if (game.status === 'final') {
    winner = game.awayScore > game.homeScore ? 'away' : 'home';
  }

  return (
    <Link
      to={`/games/${game.id}`}
      className="snap-start shrink-0 w-[260px] rounded-lg border border-gray-200 bg-white px-3 py-2.5 hover:shadow-md hover:border-gray-300 transition"
    >
      <TopRow game={game} />
      <div className="mt-2 space-y-1.5">
        <TeamRow
          team={game.awayTeam}
          score={game.awayScore}
          dim={winner === 'home'}
          showScore={showScore}
        />
        <TeamRow
          team={game.homeTeam}
          score={game.homeScore}
          dim={winner === 'away'}
          showScore={showScore}
        />
      </div>
    </Link>
  );
}

GameCard.propTypes = {
  game: PropTypes.shape({
    id: PropTypes.string.isRequired,
    status: PropTypes.string,
    date: PropTypes.string,
    awayTeam: PropTypes.shape({}),
    homeTeam: PropTypes.shape({}),
    awayScore: PropTypes.number,
    homeScore: PropTypes.number,
    liveState: PropTypes.shape({}),
  }).isRequired,
};

export default GameCard;
