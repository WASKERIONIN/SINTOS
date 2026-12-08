import { DoomerSettings } from '../audio/DoomerEngine';

interface ControlsProps {
  settings: DoomerSettings;
  isPlaying: boolean;
  progression: string;
  onSettingsChange: (settings: Partial<DoomerSettings>) => void;
  onPlay: () => void;
  onStop: () => void;
}

export default function Controls({
  settings,
  isPlaying,
  progression,
  onSettingsChange,
  onPlay,
  onStop,
}: ControlsProps) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-10">
      <div className="max-w-4xl mx-auto p-4">
        <div className="bg-black/70 backdrop-blur-md border border-white/10 rounded-2xl p-6 shadow-2xl">
          {/* Header */}
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-xl font-bold text-white/90 tracking-wide">
                СОВЕТОН
              </h1>
              <p className="text-xs text-white/40 mt-0.5">
                Russian Doomer Music Generator
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-white/50">Прогрессия</p>
              <p className="text-sm text-purple-300/80 font-mono">{progression}</p>
            </div>
          </div>

          {/* Play/Stop */}
          <div className="flex items-center gap-4 mb-5">
            <button
              onClick={isPlaying ? onStop : onPlay}
              className={`
                px-6 py-3 rounded-xl font-medium text-sm transition-all duration-300
                ${isPlaying
                  ? 'bg-red-500/20 text-red-300 border border-red-500/30 hover:bg-red-500/30'
                  : 'bg-purple-500/20 text-purple-300 border border-purple-500/30 hover:bg-purple-500/30'
                }
              `}
            >
              {isPlaying ? '⏹ Стоп' : '▶ Играть'}
            </button>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="text-xs text-white/40">Тональность:</span>
                <select
                  value={settings.key}
                  onChange={(e) => onSettingsChange({ key: e.target.value })}
                  className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white/80 outline-none focus:border-purple-500/50"
                >
                  <option value="Am">Am (Ля минор)</option>
                  <option value="Dm">Dm (Ре минор)</option>
                  <option value="Em">Em (Ми минор)</option>
                  <option value="Cm">Cm (До минор)</option>
                  <option value="F#m">F#m (Фа-диез минор)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Sliders */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <SliderControl
              label="Темп"
              value={settings.bpm}
              min={60}
              max={120}
              unit=" BPM"
              onChange={(v) => onSettingsChange({ bpm: v })}
            />
            <SliderControl
              label="Реверб"
              value={settings.reverbMix}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => onSettingsChange({ reverbMix: v })}
            />
            <SliderControl
              label="Пэды"
              value={settings.padVolume}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => onSettingsChange({ padVolume: v })}
            />
            <SliderControl
              label="Арпеджио"
              value={settings.arpVolume}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => onSettingsChange({ arpVolume: v })}
            />
            <SliderControl
              label="Бас"
              value={settings.bassVolume}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => onSettingsChange({ bassVolume: v })}
            />
            <SliderControl
              label="Мелодия"
              value={settings.melodyVolume}
              min={0}
              max={1}
              step={0.05}
              onChange={(v) => onSettingsChange({ melodyVolume: v })}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function SliderControl({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const displayValue = step < 1 ? (value * 100).toFixed(0) + '%' : value + unit;
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div className="space-y-1.5">
      <div className="flex justify-between items-center">
        <span className="text-xs text-white/50">{label}</span>
        <span className="text-xs text-white/70 font-mono">{displayValue}</span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => onChange(parseFloat(e.target.value))}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer
            [&::-webkit-slider-thumb]:appearance-none
            [&::-webkit-slider-thumb]:w-3
            [&::-webkit-slider-thumb]:h-3
            [&::-webkit-slider-thumb]:rounded-full
            [&::-webkit-slider-thumb]:bg-purple-400
            [&::-webkit-slider-thumb]:shadow-lg
            [&::-webkit-slider-thumb]:shadow-purple-500/30
            [&::-webkit-slider-thumb]:cursor-pointer
            [&::-webkit-slider-thumb]:transition-transform
            [&::-webkit-slider-thumb]:hover:scale-125"
          style={{
            background: `linear-gradient(to right, rgba(139, 92, 246, 0.6) 0%, rgba(139, 92, 246, 0.6) ${percent}%, rgba(255,255,255,0.1) ${percent}%, rgba(255,255,255,0.1) 100%)`,
          }}
        />
      </div>
    </div>
  );
}
