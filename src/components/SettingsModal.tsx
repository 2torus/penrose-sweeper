import type { FirstClickMode } from '../game/types';
import { THEME_OPTIONS, type ThemeId } from '../renderer/themes';
import type { UserSettings } from '../storage/storage';

interface SettingsModalProps {
  readonly settings: UserSettings;
  readonly onUpdate: (patch: Partial<UserSettings>) => void;
  readonly onClose: () => void;
}

const FIRST_CLICK_OPTIONS: readonly { value: FirstClickMode; label: string; hint: string }[] = [
  {
    value: 'pure-random',
    label: 'Pure random (classic Xbomb)',
    hint: 'Mines are placed before your first click. Authentic and unforgiving.',
  },
  {
    value: 'safe-tile',
    label: 'Safe first click',
    hint: 'Your first clicked tile is guaranteed not to be a mine.',
  },
  {
    value: 'safe-opening',
    label: 'Guaranteed opening (0-cascade)',
    hint: 'Your first clicked tile and all its neighbors are mine-free.',
  },
  {
    value: 'no-guess',
    label: 'No-Guess (pure deduction)',
    hint: 'Generates a board verified solvable from your opening click with zero 50/50 guesses.',
  },
];

export function SettingsModal({ settings, onUpdate, onClose }: SettingsModalProps) {
  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Settings">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Settings</h2>
          <button type="button" className="btn-icon" onClick={onClose} aria-label="Close settings">
            ✕
          </button>
        </div>

        <div className="modal-body">
          <fieldset className="settings-group">
            <legend>Visual Theme</legend>
            {THEME_OPTIONS.map((t) => (
              <label key={t.id} className="radio-option">
                <input
                  type="radio"
                  name="theme"
                  checked={settings.theme === t.id}
                  onChange={() => onUpdate({ theme: t.id as ThemeId })}
                />
                <span>
                  <strong>{t.name}</strong>
                  <small>{t.description}</small>
                </span>
              </label>
            ))}
          </fieldset>

          <fieldset className="settings-group">
            <legend>First-Click Behavior</legend>
            {FIRST_CLICK_OPTIONS.map((opt) => (
              <label key={opt.value} className="radio-option">
                <input
                  type="radio"
                  name="firstClickMode"
                  checked={settings.firstClickMode === opt.value}
                  onChange={() => onUpdate({ firstClickMode: opt.value })}
                />
                <span>
                  <strong>{opt.label}</strong>
                  <small>{opt.hint}</small>
                </span>
              </label>
            ))}
          </fieldset>

          <div className="settings-group">
            <label className="checkbox-option">
              <input
                type="checkbox"
                checked={settings.allowQuestionMarks}
                onChange={(e) => onUpdate({ allowQuestionMarks: e.target.checked })}
              />
              <span>
                <strong>Question marks (?)</strong>
                <small>Right-click cycles Flag → ? → Empty</small>
              </span>
            </label>

            <label className="checkbox-option">
              <input
                type="checkbox"
                checked={settings.highlightNeighbors}
                onChange={(e) => onUpdate({ highlightNeighbors: e.target.checked })}
              />
              <span>
                <strong>Highlight neighbors on hover</strong>
                <small>Shows the active vertex- or edge-sharing neighborhood</small>
              </span>
            </label>

            <label className="checkbox-option">
              <input
                type="checkbox"
                checked={settings.showPenroseArcs}
                onChange={(e) => onUpdate({ showPenroseArcs: e.target.checked })}
              />
              <span>
                <strong>Penrose matching-rule arcs</strong>
                <small>Draws subtle red/blue aperiodic matching arcs on Penrose P2 &amp; P3 tiles</small>
              </span>
            </label>

            <label className="checkbox-option">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdate({ soundEnabled: e.target.checked })}
              />
              <span>
                <strong>Retro sound effects</strong>
                <small>Synthesized clicks, flag ticks, win chime, and mine boom</small>
              </span>
            </label>
          </div>

          <div className="settings-group">
            <label className="text-option">
              <span>Default Player Name (for High Scores)</span>
              <input
                type="text"
                maxLength={24}
                placeholder="Anonymous"
                value={settings.playerName}
                onChange={(e) => onUpdate({ playerName: e.target.value })}
              />
            </label>
          </div>
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
