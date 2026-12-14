import PropTypes from 'prop-types';
import { avg, ip, era } from './playerStats';

// Compact one-line batting summary for cards (roster + directory).
// Hides when the player hasn't come to the plate yet.
export function BattingLine({ row }) {
  if (!row || (row.AB === 0 && row.BB === 0)) return null;
  return (
    <div className="mt-2 pt-2 border-t border-gray-100 text-[11px] text-gray-600 font-mono tabular-nums">
      <span className="font-bold text-cwl-navy">{avg(row.H, row.AB)}</span>
      {' · '}
      {`${row.H}/${row.AB}`}
      {row.HR > 0 && ` · ${row.HR} HR`}
      {row.RBI > 0 && ` · ${row.RBI} RBI`}
    </div>
  );
}

BattingLine.propTypes = {
  row: PropTypes.shape({
    AB: PropTypes.number,
    H: PropTypes.number,
    HR: PropTypes.number,
    RBI: PropTypes.number,
    BB: PropTypes.number,
  }),
};

BattingLine.defaultProps = { row: null };

// Compact one-line pitching summary. Hides when no outs recorded.
export function PitchingLine({ row }) {
  if (!row || !row.outs) return null;
  return (
    <div className="mt-1 text-[11px] text-gray-600 font-mono tabular-nums">
      {`${ip(row.outs)} IP · ${row.K} K · ${era(row.R, row.outs)} ERA`}
    </div>
  );
}

PitchingLine.propTypes = {
  row: PropTypes.shape({
    outs: PropTypes.number,
    K: PropTypes.number,
    R: PropTypes.number,
  }),
};

PitchingLine.defaultProps = { row: null };
