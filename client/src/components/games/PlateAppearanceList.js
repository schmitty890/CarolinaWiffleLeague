import PropTypes from 'prop-types';
import { outcomeShort } from './baseball';

function halfLabel(half, inning) {
  return `${half === 'top' ? 'TOP' : 'BOT'} ${inning}`;
}

function PlateAppearanceList({ pas, onEdit, onDelete }) {
  if (pas.length === 0) {
    return (
      <div className="mt-3 text-sm text-gray-500 italic">
        No plate appearances yet.
      </div>
    );
  }
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="min-w-full divide-y divide-gray-200 text-xs">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">#</th>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">Half</th>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">Batter</th>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">Pitcher</th>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">Result</th>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">Count</th>
            <th className="px-2 py-1 text-left font-semibold text-gray-700">RBI/R</th>
            <th className="px-2 py-1 text-right font-semibold text-gray-700">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {pas.map((pa) => (
            <tr key={pa.id}>
              <td className="px-2 py-1 font-mono text-gray-500">{pa.sequence}</td>
              <td className="px-2 py-1 font-mono text-gray-700">{halfLabel(pa.half, pa.inning)}</td>
              <td className="px-2 py-1">{pa.batter?.name || pa.batter?.email || '—'}</td>
              <td className="px-2 py-1 text-gray-600">{pa.pitcher?.name || pa.pitcher?.email || '—'}</td>
              <td className="px-2 py-1 font-mono font-semibold">{outcomeShort(pa.outcome)}</td>
              <td className="px-2 py-1 font-mono text-gray-600">
                {`${pa.finalCount?.balls ?? 0}-${pa.finalCount?.strikes ?? 0}`}
              </td>
              <td className="px-2 py-1 font-mono">
                {`${pa.rbi || 0}/${pa.runsScored || 0}`}
              </td>
              <td className="px-2 py-1 text-right space-x-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => onEdit(pa)}
                  className="text-cwl-navy hover:underline"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(pa)}
                  className="text-cwl-red hover:underline"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

PlateAppearanceList.propTypes = {
  pas: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string,
    sequence: PropTypes.number,
  })).isRequired,
  onEdit: PropTypes.func.isRequired,
  onDelete: PropTypes.func.isRequired,
};

export default PlateAppearanceList;
