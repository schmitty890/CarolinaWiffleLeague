import {
  useEffect, useMemo, useRef, useState,
} from 'react';
import PropTypes from 'prop-types';
import FormInput from '../form/FormInput';
import FormSelect from '../form/FormSelect';
import FormTextarea from '../form/FormTextarea';
import Button from '../form/Button';
import { OUTCOMES, defaultBasesReached } from './baseball';

const emptyForm = {
  inning: '1',
  half: 'top',
  batter: '',
  pitcher: '',
  outcome: 'single',
  basesReached: '1',
  rbi: '0',
  runsScored: '0',
  balls: '0',
  strikes: '0',
  notes: '',
};

function paToForm(pa) {
  return {
    inning: String(pa.inning ?? 1),
    half: pa.half || 'top',
    batter: pa.batter?.id || '',
    pitcher: pa.pitcher?.id || '',
    outcome: pa.outcome || 'single',
    basesReached: String(pa.basesReached ?? 0),
    rbi: String(pa.rbi ?? 0),
    runsScored: String(pa.runsScored ?? 0),
    balls: String(pa.finalCount?.balls ?? 0),
    strikes: String(pa.finalCount?.strikes ?? 0),
    notes: pa.notes || '',
  };
}

function saveButtonText(saving, isEdit) {
  if (saving) return 'Saving…';
  return isEdit ? 'Update' : 'Commit at-bat';
}

function normalizeHalf(value, fallback) {
  if (value === 'top' || value === 'bottom') return value;
  return fallback;
}

function PlateAppearanceForm({
  game, batterRoster, pitcherRoster, existingPA, onSave, onCancel, saving,
}) {
  const isEdit = !!existingPA;
  const [form, setForm] = useState(emptyForm);
  // Track the open-mode so a parent re-render doesn't blow away in-progress
  // edits. We only fully reset when a different PA is loaded for editing.
  const lastEditedId = useRef(null);

  // Initial load: full reset for create, or load existing PA for edit.
  useEffect(() => {
    if (existingPA && existingPA.id !== lastEditedId.current) {
      setForm(paToForm(existingPA));
      lastEditedId.current = existingPA.id;
    } else if (!existingPA && lastEditedId.current !== null) {
      // Switched from edit-mode back to create-mode → reset.
      const ls = game.liveState || {};
      setForm({
        ...emptyForm,
        inning: String(ls.inning || 1),
        half: ls.half === 'bottom' ? 'bottom' : 'top',
      });
      lastEditedId.current = null;
    } else if (!existingPA && lastEditedId.current === null && form.batter === '' && form.pitcher === '') {
      // First mount in create mode — seed inning/half from liveState.
      const ls = game.liveState || {};
      setForm((f) => ({
        ...f,
        inning: String(ls.inning || 1),
        half: ls.half === 'bottom' ? 'bottom' : 'top',
      }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [existingPA]);

  // Sync inning/half from game liveState as it auto-advances (after a save
  // triggers a half rollover, etc.) — without disturbing other form fields.
  const lsInning = game.liveState?.inning;
  const lsHalf = game.liveState?.half;
  useEffect(() => {
    if (existingPA) return; // don't override edit-in-progress
    setForm((f) => ({
      ...f,
      inning: String(lsInning || f.inning),
      half: normalizeHalf(lsHalf, f.half),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lsInning, lsHalf]);

  const handleOutcomeChange = (e) => {
    const next = e.target.value;
    setForm((f) => ({
      ...f,
      outcome: next,
      basesReached: String(defaultBasesReached(next)),
    }));
  };

  // Pitch button handlers — local count tracking. Auto-set outcome on
  // saturation so the next "Save" commits the right PA result.
  const handlePitchBall = () => {
    setForm((f) => {
      const next = Math.min(4, (Number(f.balls) || 0) + 1);
      const update = { ...f, balls: String(next) };
      if (next >= 4) {
        update.outcome = 'walk';
        update.basesReached = '1';
      }
      return update;
    });
  };
  const handlePitchStrike = () => {
    setForm((f) => {
      const next = Math.min(3, (Number(f.strikes) || 0) + 1);
      const update = { ...f, strikes: String(next) };
      if (next >= 3) {
        update.outcome = 'strikeout';
        update.basesReached = '0';
      }
      return update;
    });
  };
  const handlePitchFoul = () => {
    // Foul-strike rule: counts as a strike unless already at 2 strikes.
    setForm((f) => {
      const cur = Number(f.strikes) || 0;
      if (cur >= 2) return f;
      return { ...f, strikes: String(cur + 1) };
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await onSave({
      inning: Number(form.inning) || 1,
      half: form.half,
      batter: form.batter,
      pitcher: form.pitcher,
      outcome: form.outcome,
      basesReached: Number(form.basesReached) || 0,
      rbi: Number(form.rbi) || 0,
      runsScored: Number(form.runsScored) || 0,
      finalCount: {
        balls: Number(form.balls) || 0,
        strikes: Number(form.strikes) || 0,
      },
      notes: form.notes,
    });
    // After successful save (parent handles errors), reset only the per-PA
    // fields. Pitcher and half/inning persist so the scorekeeper can keep
    // moving without re-picking everything.
    if (!isEdit) {
      setForm((f) => ({
        ...f,
        batter: '',
        outcome: 'single',
        basesReached: '1',
        rbi: '0',
        runsScored: '0',
        balls: '0',
        strikes: '0',
        notes: '',
      }));
    }
  };

  const playerOption = (p) => (
    <option key={p.id} value={p.id}>
      {`${p.name || p.email}${p.jerseyNumber != null ? ` #${p.jerseyNumber}` : ''}`}
    </option>
  );

  // Top → away bats, bottom → home bats.
  const batters = useMemo(() => (
    form.half === 'top' ? batterRoster.away : batterRoster.home
  ), [batterRoster, form.half]);
  const pitchers = useMemo(() => (
    form.half === 'top' ? pitcherRoster.home : pitcherRoster.away
  ), [pitcherRoster, form.half]);

  return (
    <form onSubmit={handleSubmit} className="mt-4 p-4 bg-white border border-gray-200 rounded-md">
      <h4 className="text-sm font-bold text-cwl-navy">
        {isEdit ? 'Edit plate appearance' : 'Live at-bat'}
      </h4>

      {/* Pitch tracker — only useful for new at-bats, not edits */}
      {!isEdit && (
        <div className="mt-3 p-3 bg-gray-50 rounded-md">
          <div className="flex items-center justify-between mb-2">
            <div className="text-xs font-bold uppercase tracking-wider text-gray-500">Count</div>
            <div className="font-mono text-2xl font-extrabold text-cwl-navy tabular-nums">
              {`${form.balls}-${form.strikes}`}
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2">
            <button
              type="button"
              onClick={handlePitchBall}
              className="h-12 rounded-md bg-green-600 hover:bg-green-700 text-white font-bold text-sm shadow-sm"
            >
              Ball
            </button>
            <button
              type="button"
              onClick={handlePitchStrike}
              className="h-12 rounded-md bg-cwl-red hover:bg-red-700 text-white font-bold text-sm shadow-sm"
            >
              Strike
            </button>
            <button
              type="button"
              onClick={handlePitchFoul}
              className="h-12 rounded-md bg-yellow-500 hover:bg-yellow-600 text-white font-bold text-sm shadow-sm"
            >
              Foul
            </button>
            <button
              type="button"
              onClick={() => setForm((f) => ({ ...f, outcome: 'single', basesReached: '1' }))}
              className="h-12 rounded-md bg-cwl-navy hover:bg-blue-900 text-white font-bold text-sm shadow-sm"
              title="Pick the outcome below"
            >
              In Play
            </button>
          </div>
          <p className="mt-2 text-xs text-gray-500">
            Ball/Strike/Foul track the count. At 4 balls or 3 strikes, the
            outcome auto-fills (Walk/Strikeout) — review and click Commit at-bat.
          </p>
        </div>
      )}

      <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormInput
          id="pa-inning"
          type="number"
          min="1"
          max="9"
          label="Inning"
          inputClassName="font-mono"
          value={form.inning}
          onChange={(e) => setForm({ ...form, inning: e.target.value })}
        />
        <FormSelect
          id="pa-half"
          label="Half"
          value={form.half}
          onChange={(e) => setForm({ ...form, half: e.target.value })}
        >
          <option value="top">Top (away batting)</option>
          <option value="bottom">Bottom (home batting)</option>
        </FormSelect>
        <FormSelect
          id="pa-outcome"
          label="Outcome"
          value={form.outcome}
          onChange={handleOutcomeChange}
        >
          {OUTCOMES.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </FormSelect>
        <FormSelect
          id="pa-batter"
          label="Batter"
          required
          value={form.batter}
          onChange={(e) => setForm({ ...form, batter: e.target.value })}
        >
          <option value="" disabled>— pick —</option>
          {batters.map(playerOption)}
        </FormSelect>
        <FormSelect
          id="pa-pitcher"
          label="Pitcher (persists)"
          required
          value={form.pitcher}
          onChange={(e) => setForm({ ...form, pitcher: e.target.value })}
        >
          <option value="" disabled>— pick —</option>
          {pitchers.map(playerOption)}
        </FormSelect>
        <FormInput
          id="pa-bases"
          type="number"
          min="0"
          max="4"
          label="Bases reached"
          hint="(0 = out)"
          inputClassName="font-mono"
          value={form.basesReached}
          onChange={(e) => setForm({ ...form, basesReached: e.target.value })}
        />
        <FormInput
          id="pa-rbi"
          type="number"
          min="0"
          label="RBI"
          inputClassName="font-mono"
          value={form.rbi}
          onChange={(e) => setForm({ ...form, rbi: e.target.value })}
        />
        <FormInput
          id="pa-runs"
          type="number"
          min="0"
          label="Runs scored on PA"
          inputClassName="font-mono"
          value={form.runsScored}
          onChange={(e) => setForm({ ...form, runsScored: e.target.value })}
        />
        <FormTextarea
          id="pa-notes"
          label="Notes"
          rows={2}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
        />
      </div>
      <div className="mt-4 flex gap-3">
        <Button type="submit" disabled={saving || !form.batter || !form.pitcher}>
          {saveButtonText(saving, isEdit)}
        </Button>
        <Button variant="secondary" onClick={onCancel}>
          {isEdit ? 'Cancel' : 'Done'}
        </Button>
      </div>
    </form>
  );
}

PlateAppearanceForm.propTypes = {
  game: PropTypes.shape({
    liveState: PropTypes.shape({
      inning: PropTypes.number,
      half: PropTypes.string,
    }),
  }).isRequired,
  batterRoster: PropTypes.shape({
    home: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
    away: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  }).isRequired,
  pitcherRoster: PropTypes.shape({
    home: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
    away: PropTypes.arrayOf(PropTypes.shape({})).isRequired,
  }).isRequired,
  existingPA: PropTypes.shape({
    id: PropTypes.string,
  }),
  onSave: PropTypes.func.isRequired,
  onCancel: PropTypes.func.isRequired,
  saving: PropTypes.bool,
};

PlateAppearanceForm.defaultProps = {
  existingPA: null,
  saving: false,
};

export default PlateAppearanceForm;
