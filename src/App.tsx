import { useState, useEffect, useRef, useCallback } from 'react';
import { DoomerEngine, DoomerSettings } from './audio/DoomerEngine';
import Visualizer from './components/Visualizer';
import Controls from './components/Controls';

export default function App() {
  const engineRef = useRef<DoomerEngine | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progression, setProgression] = useState('i → VI → III → VII');
  const [settings, setSettings] = useState<DoomerSettings>({
    bpm: 80,
    key: 'Am',
    reverbMix: 0.6,
    padVolume: 0.4,
    arpVolume: 0.3,
    bassVolume: 0.5,
    melodyVolume: 0.25,
  });

  useEffect(() => {
    const engine = new DoomerEngine();
    engine.init().then(() => {
      engineRef.current = engine;
    });

    return () => {
      engine.destroy();
    };
  }, []);

  const handlePlay = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.start();
      setIsPlaying(true);
      setProgression(engineRef.current.getCurrentProgression());
    }
  }, []);

  const handleStop = useCallback(() => {
    if (engineRef.current) {
      engineRef.current.stop();
      setIsPlaying(false);
    }
  }, []);

  const handleSettingsChange = useCallback((newSettings: Partial<DoomerSettings>) => {
    setSettings(prev => ({ ...prev, ...newSettings }));
    if (engineRef.current) {
      engineRef.current.updateSettings(newSettings);
    }
  }, []);

  const getAnalyserData = useCallback(() => {
    return engineRef.current?.getAnalyserData() || new Uint8Array(128);
  }, []);

  const getWaveformData = useCallback(() => {
    return engineRef.current?.getWaveformData() || new Uint8Array(128);
  }, []);

  return (
    <div className="min-h-screen w-full overflow-hidden bg-[#0a0a1a] relative">
      {/* Background visualizer */}
      <Visualizer
        getAnalyserData={getAnalyserData}
        getWaveformData={getWaveformData}
        isPlaying={isPlaying}
      />

      {/* Center content */}
      <div className="relative z-10 flex flex-col items-center justify-center min-h-screen pb-48 px-4">
        {/* Title area */}
        <div className="text-center mb-8">
          <h1 className="text-5xl md:text-7xl font-bold text-white/90 tracking-tight mb-2">
            СОВЕТ<span className="text-purple-400/80">ОН</span>
          </h1>
          <p className="text-white/30 text-sm tracking-widest uppercase">
            Soviet Doomer Music Generator
          </p>
        </div>

        {/* Status indicator */}
        <div className={`
          flex items-center gap-3 px-5 py-2.5 rounded-full border transition-all duration-500
          ${isPlaying
            ? 'bg-purple-500/10 border-purple-500/30'
            : 'bg-white/5 border-white/10'
          }
        `}>
          <div className={`
            w-2 h-2 rounded-full transition-all duration-500
            ${isPlaying
              ? 'bg-purple-400 shadow-lg shadow-purple-500/50 animate-pulse'
              : 'bg-white/30'
            }
          `} />
          <span className={`text-sm ${isPlaying ? 'text-purple-300/80' : 'text-white/40'}`}>
            {isPlaying ? 'Генерация музыки...' : 'Нажми "Играть" для начала'}
          </span>
        </div>

        {/* Atmospheric quote */}
        <div className="mt-8 max-w-md text-center">
          <p className="text-white/20 text-sm italic leading-relaxed">
            «Ночь. Панельки. Бессонница. Где-то далеко играет радио, 
            а ты смотришь в окно и думаешь о том, как всё могло быть иначе...»
          </p>
        </div>
      </div>

      {/* Controls */}
      <Controls
        settings={settings}
        isPlaying={isPlaying}
        progression={progression}
        onSettingsChange={handleSettingsChange}
        onPlay={handlePlay}
        onStop={handleStop}
      />
    </div>
  );
}
