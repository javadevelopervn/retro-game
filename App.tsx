
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GameState, GameTheme, Target, GameFeedback, TargetType, FloatingText, LevelBrief } from './types';
import { generateTheme, getPerformanceFeedback, generateLevelBrief } from './services/geminiService';
import TargetItem from './components/TargetItem';

const BASE_TIME = 25;
const BASE_QUOTA = 250;

const App: React.FC = () => {
  const [gameState, setGameState] = useState<GameState>('LOBBY');
  const [theme, setTheme] = useState<GameTheme | null>(null);
  const [currentLevel, setCurrentLevel] = useState(1);
  const [levelScore, setLevelScore] = useState(0);
  const [totalScore, setTotalScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(BASE_TIME);
  const [targets, setTargets] = useState<Target[]>([]);
  const [feedback, setFeedback] = useState<GameFeedback | null>(null);
  const [levelBrief, setLevelBrief] = useState<LevelBrief | null>(null);
  const [combo, setCombo] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [isFrenzy, setIsFrenzy] = useState(false);
  const [isTimeFrozen, setIsTimeFrozen] = useState(false);
  const [hasShield, setHasShield] = useState(false);
  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('click_master_highscore');
    return saved ? parseInt(saved, 10) : 0;
  });

  const timerRef = useRef<any>(null);
  const targetSpawnerRef = useRef<any>(null);
  const targetIdCounter = useRef(0);
  const floatingIdCounter = useRef(0);

  const levelQuota = BASE_QUOTA + (currentLevel - 1) * 200;

  const getDifficulty = useCallback(() => {
    const progress = currentLevel / 10; // Difficulty scales with level
    const freezeFactor = isTimeFrozen ? 0.5 : 1;
    return {
      spawnInterval: Math.max(150, (isFrenzy ? 120 : 600) - (progress * 400)),
      lifetime: Math.max(500, (1500 - (progress * 1000)) / (isTimeFrozen ? 0.6 : 1)),
      driftRange: (20 + (progress * 120)) * (isTimeFrozen ? 0.3 : 1),
      bombChance: 0.1 + (progress * 0.2),
      specialChance: 0.15,
    };
  }, [currentLevel, isFrenzy, isTimeFrozen]);

  const addFloatingText = (x: number, y: number, text: string, color: string) => {
    const id = ++floatingIdCounter.current;
    setFloatingTexts(prev => [...prev, { id, x, y, text, color }]);
    setTimeout(() => {
      setFloatingTexts(prev => prev.filter(t => t.id !== id));
    }, 1000);
  };

  const initializeTheme = async () => {
    setGameState('LOADING');
    try {
      const newTheme = await generateTheme();
      setTheme(newTheme);
      setGameState('LOBBY');
    } catch (error) {
      setTheme({
        name: "Neon Abyss",
        emoji: "💥",
        targetEmoji: "⚡",
        backgroundColor: "bg-slate-950",
        accentColor: "text-emerald-400",
        description: "The machine is hungry. Feed it clicks."
      });
      setGameState('LOBBY');
    }
  };

  const prepareLevel = async (level: number) => {
    setGameState('LOADING');
    try {
      if (theme) {
        const brief = await generateLevelBrief(level, theme.name);
        setLevelBrief(brief);
        setGameState('LEVEL_TRANSITION');
      }
    } catch (e) {
      setLevelBrief({ title: `Sector ${level}`, objective: "High speed clicking required.", commentary: "Watch your fingers." });
      setGameState('LEVEL_TRANSITION');
    }
  };

  useEffect(() => { initializeTheme(); }, []);

  const spawnTarget = useCallback(() => {
    const diff = getDifficulty();
    const id = ++targetIdCounter.current;
    const rand = Math.random();
    
    let type: TargetType = 'NORMAL';
    if (rand < 0.04) type = 'FREEZE';
    else if (rand < 0.07) type = 'SHIELD';
    else if (rand < 0.14) type = 'BONUS';
    else if (rand < 0.22) type = 'TANK';
    else if (rand < 0.28) type = 'GHOST';
    else if (rand < 0.28 + diff.bombChance) type = 'BOMB';

    const size = type === 'TANK' ? 85 : (type === 'BONUS' || type === 'FREEZE') ? 40 : 65;
    const x = Math.random() * 80 + 10;
    const y = Math.random() * 70 + 15;
    
    const newTarget: Target = {
      id, x, y, size, type,
      points: type === 'BONUS' ? 50 : type === 'TANK' ? 100 : type === 'BOMB' ? -75 : 15,
      createdAt: Date.now(),
      expiresAt: Date.now() + diff.lifetime,
      driftX: (Math.random() - 0.5) * diff.driftRange * 2,
      driftY: (Math.random() - 0.5) * diff.driftRange * 2,
      hp: type === 'TANK' ? 3 : 1
    };

    setTargets(prev => [...prev, newTarget]);
    setTimeout(() => {
      setTargets(prev => {
        const found = prev.find(t => t.id === id);
        if (found && found.type !== 'BOMB') {
          setCombo(0);
          setMultiplier(1);
        }
        return prev.filter(t => t.id !== id);
      });
    }, diff.lifetime);
  }, [getDifficulty]);

  useEffect(() => {
    if (gameState === 'PLAYING') {
      const diff = getDifficulty();
      targetSpawnerRef.current = setTimeout(() => {
        spawnTarget();
        if (isFrenzy || Math.random() > 0.75) spawnTarget();
      }, diff.spawnInterval);
      return () => clearTimeout(targetSpawnerRef.current);
    }
  }, [gameState, spawnTarget, timeLeft, getDifficulty, isFrenzy]);

  const startLevel = () => {
    setLevelScore(0);
    setTimeLeft(BASE_TIME);
    setTargets([]);
    setIsFrenzy(false);
    setIsTimeFrozen(false);
    setGameState('PLAYING');

    timerRef.current = window.setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 0) { checkLevelOutcome(); return 0; }
        return isTimeFrozen ? prev - 0.5 : prev - 1;
      });
    }, 1000);
  };

  const checkLevelOutcome = async () => {
    if (timerRef.current) clearInterval(timerRef.current);
    
    // Use the functional state or local variable to check the score accurately
    setLevelScore(current => {
      if (current >= levelQuota) {
        const nextLevel = currentLevel + 1;
        setCurrentLevel(nextLevel);
        prepareLevel(nextLevel);
        return current;
      } else {
        handleGameOver();
        return current;
      }
    });
  };

  const handleGameOver = async () => {
    setGameState('LOADING');
    try {
      if (theme) {
        const aiFeedback = await getPerformanceFeedback(totalScore, theme.name, currentLevel);
        setFeedback(aiFeedback);
      }
    } catch (error) {
      setFeedback({ rank: "Glitch", comment: "The loop ends here." });
    }
    if (totalScore > highScore) {
      setHighScore(totalScore);
      localStorage.setItem('click_master_highscore', totalScore.toString());
    }
    setGameState('GAMEOVER');
  };

  const handleTargetClick = (id: number, points: number, type: string) => {
    const target = targets.find(t => t.id === id);
    if (!target) return;

    if (type === 'BOMB') {
      setCombo(0);
      setMultiplier(1);
      setLevelScore(prev => Math.max(0, prev + points));
      setTotalScore(prev => Math.max(0, prev + points));
      addFloatingText(target.x, target.y, "CRITICAL ERROR! -75", "text-red-500");
      setTargets(prev => prev.filter(t => t.id !== id));
      return;
    }

    if (type === 'TANK' && target.hp > 1) {
      setTargets(prev => prev.map(t => t.id === id ? { ...t, hp: t.hp - 1 } : t));
      addFloatingText(target.x, target.y, "ARMOR HIT", "text-purple-400");
      return;
    }

    if (type === 'FREEZE') {
      setIsTimeFrozen(true);
      setTimeout(() => setIsTimeFrozen(false), 3000);
      addFloatingText(target.x, target.y, "CRYO-LOCK", "text-blue-400 font-bold");
    } else if (type === 'SHIELD') {
      setHasShield(true);
      addFloatingText(target.x, target.y, "REFLECTOR READY", "text-green-400");
    }

    const newCombo = combo + 1;
    setCombo(newCombo);
    
    let newMult = 1;
    if (newCombo >= 50) newMult = 5;
    else if (newCombo >= 25) newMult = 3;
    else if (newCombo >= 10) newMult = 2;
    setMultiplier(newMult);

    if (newCombo === 20) {
      setIsFrenzy(true);
      setTimeout(() => setIsFrenzy(false), 5000);
    }

    const earned = points * newMult;
    setLevelScore(prev => prev + earned);
    setTotalScore(prev => prev + earned);
    addFloatingText(target.x, target.y, `+${earned}`, theme?.accentColor || "text-white");
    setTargets(prev => prev.filter(t => t.id !== id));
  };

  const handleMissClick = (e: React.MouseEvent) => {
    if (gameState !== 'PLAYING') return;
    if (hasShield) {
      setHasShield(false);
      addFloatingText((e.clientX / window.innerWidth) * 100, (e.clientY / window.innerHeight) * 100, "REFLECTED!", "text-green-500");
      return;
    }
    setCombo(0);
    setMultiplier(1);
    setLevelScore(prev => Math.max(0, prev - 10));
    setTotalScore(prev => Math.max(0, prev - 10));
    addFloatingText((e.clientX / window.innerWidth) * 100, (e.clientY / window.innerHeight) * 100, "-10", "text-red-400");
  };

  if (!theme || gameState === 'LOADING') {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-black text-white p-6 text-center">
        <div className="w-24 h-24 border-b-4 border-r-4 border-cyan-500 rounded-full animate-spin mb-8"></div>
        <h2 className="text-3xl font-orbitron animate-pulse tracking-[0.3em] uppercase">Synchronizing Neural Net...</h2>
      </div>
    );
  }

  return (
    <div className={`h-screen w-screen overflow-hidden flex flex-col transition-all duration-700
      ${theme.backgroundColor} ${isFrenzy ? 'ring-inset ring-[20px] ring-yellow-500/30' : ''}
      ${isTimeFrozen ? 'sepia-[0.3] brightness-90' : ''}
    `}>
      
      {/* HUD Header */}
      <div className="h-32 flex items-center justify-between px-12 bg-black/60 backdrop-blur-3xl z-50 border-b border-white/10 shadow-2xl">
        <div className="flex items-center gap-10">
          <div className={`text-7xl transition-all duration-500 ${isFrenzy ? 'scale-125 drop-shadow-[0_0_20px_rgba(234,179,8,1)]' : ''}`}>{theme.emoji}</div>
          <div>
            <h1 className={`text-4xl font-black font-orbitron ${theme.accentColor} tracking-tighter uppercase leading-none mb-2`}>{theme.name}</h1>
            <div className="flex items-center gap-6">
              <span className="text-[12px] text-white/40 font-black uppercase tracking-[0.3em]">SEC {currentLevel}</span>
              <div className="h-3 w-40 bg-white/10 rounded-full overflow-hidden border border-white/5">
                <div className={`h-full transition-all duration-300 ${theme.accentColor.replace('text-', 'bg-')}`} 
                     style={{ width: `${Math.min(100, (levelScore / levelQuota) * 100)}%` }}></div>
              </div>
              <span className={`text-[12px] font-black uppercase tracking-widest ${levelScore >= levelQuota ? 'text-green-400' : 'text-slate-500'}`}>
                {levelScore >= levelQuota ? 'QUOTA MET' : `${levelQuota - levelScore} TO GO`}
              </span>
            </div>
          </div>
        </div>

        <div className="flex gap-16 items-center">
          <div className="text-right">
            <p className="text-[10px] text-white/30 uppercase font-black tracking-[0.4em]">COMBO</p>
            <div className="flex items-center gap-4">
              <p className={`text-4xl font-orbitron font-black ${multiplier > 1 ? 'text-yellow-400 animate-pulse' : 'text-slate-600'}`}>X{multiplier}</p>
              <p className="text-3xl font-orbitron text-white">{combo}</p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[10px] text-white/30 uppercase font-black tracking-[0.4em]">TOTAL SCORE</p>
            <p className={`text-6xl font-black font-orbitron ${theme.accentColor} drop-shadow-lg`}>{totalScore}</p>
          </div>

          <div className={`text-center rounded-[30px] p-5 min-w-[140px] border-2 transition-all duration-500
            ${timeLeft < 8 ? 'bg-red-600/30 border-red-500 shadow-[0_0_30px_rgba(239,68,68,0.4)]' : 'bg-black/80 border-white/10'}`}>
            <p className="text-[10px] text-white/40 uppercase font-black tracking-widest mb-1">STABILITY</p>
            <p className={`text-4xl font-black font-orbitron ${timeLeft < 8 ? 'text-white animate-ping' : 'text-white'}`}>
              {Math.ceil(timeLeft)}%
            </p>
          </div>
        </div>
      </div>

      {/* Main Game Area */}
      <main className="flex-1 relative overflow-hidden cursor-crosshair" onClick={handleMissClick}>
        
        {/* Floating Texts */}
        {floatingTexts.map(ft => (
          <div key={ft.id} className={`absolute pointer-events-none font-orbitron font-black text-2xl animate-[float_1s_ease-out_forwards] z-40 ${ft.color}`} style={{ left: `${ft.x}%`, top: `${ft.y}%` }}>
            {ft.text}
          </div>
        ))}

        {gameState === 'LOBBY' && (
          <div className="absolute inset-0 flex items-center justify-center p-10 bg-black/60 backdrop-blur-md">
            <div className="bg-slate-900/95 p-20 rounded-[80px] border border-white/10 max-w-3xl text-center shadow-[0_0_100px_rgba(0,0,0,0.8)] border-t-white/20">
              <div className="text-[120px] mb-12 transform hover:scale-110 transition-transform duration-500">{theme.emoji}</div>
              <h2 className={`text-7xl font-black font-orbitron mb-8 ${theme.accentColor} tracking-tight`}>{theme.name}</h2>
              <p className="text-white/60 text-2xl mb-16 font-light italic leading-relaxed">"{theme.description}"</p>
              <button onClick={() => prepareLevel(1)} className="w-full py-8 px-16 rounded-full bg-white text-black font-black text-5xl font-orbitron hover:scale-[1.05] active:scale-95 transition-all shadow-2xl">
                START CAMPAIGN
              </button>
            </div>
          </div>
        )}

        {gameState === 'LEVEL_TRANSITION' && levelBrief && (
          <div className="absolute inset-0 flex items-center justify-center p-10 bg-black/80 backdrop-blur-xl z-[100]">
            <div className="bg-slate-900/90 p-16 rounded-[60px] border-2 border-white/10 max-w-4xl w-full shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 p-8 opacity-20 text-9xl">{theme.emoji}</div>
              <p className={`text-sm font-black font-orbitron ${theme.accentColor} mb-2 tracking-[0.5em] uppercase`}>Level {currentLevel} Authorization Required</p>
              <h3 className="text-6xl font-black font-orbitron text-white mb-8 leading-none uppercase">{levelBrief.title}</h3>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-10 mb-12">
                <div className="bg-black/50 p-10 rounded-[40px] border border-white/10">
                  <p className="text-white/40 text-[10px] font-black tracking-widest uppercase mb-4">Objective</p>
                  <p className="text-white text-xl leading-relaxed font-medium">{levelBrief.objective}</p>
                </div>
                <div className="bg-white/5 p-10 rounded-[40px] border border-white/5 border-dashed">
                  <p className="text-white/40 text-[10px] font-black tracking-widest uppercase mb-4">Quota</p>
                  <p className="text-5xl font-orbitron font-black text-white">{levelQuota} <span className="text-sm text-slate-500 font-normal">PTS</span></p>
                </div>
              </div>

              <div className="mb-12 p-8 bg-black/40 border-l-4 border-yellow-500 rounded-r-3xl">
                <p className="text-yellow-500/60 text-[10px] font-black tracking-widest uppercase mb-2">Gemini Commentary</p>
                <p className="text-white/80 italic text-lg leading-relaxed">"{levelBrief.commentary}"</p>
              </div>

              <button onClick={startLevel} className="w-full py-8 rounded-full bg-white text-black font-black text-4xl font-orbitron hover:bg-white/90 active:scale-[0.98] transition-all shadow-[0_20px_40px_rgba(255,255,255,0.1)]">
                ENGAGE LEVEL
              </button>
            </div>
          </div>
        )}

        {gameState === 'PLAYING' && (
          <div className="w-full h-full relative">
            {targets.map(target => (
              <TargetItem key={target.id} target={target} themeEmoji={theme.targetEmoji} onClick={handleTargetClick} />
            ))}
            <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: `radial-gradient(circle, rgba(255,255,255,0.1) 2px, transparent 2px)`, backgroundSize: '60px 60px' }}></div>
          </div>
        )}

        {gameState === 'GAMEOVER' && (
          <div className="absolute inset-0 flex items-center justify-center p-10 bg-black/95 backdrop-blur-3xl z-[200]">
            <div className="bg-slate-900/90 border-2 border-red-500/20 p-20 rounded-[80px] max-w-4xl w-full text-center shadow-[0_0_100px_rgba(239,68,68,0.2)]">
              <h2 className="text-red-500 font-orbitron font-black tracking-[0.8em] text-lg mb-8 uppercase">Neural Failure</h2>
              
              <div className="flex justify-center items-end gap-6 mb-4">
                <div className="text-9xl font-black font-orbitron text-white">{totalScore}</div>
                <div className="text-2xl text-slate-500 font-orbitron mb-4 uppercase tracking-widest">PTS</div>
              </div>
              <p className={`text-2xl font-orbitron ${theme.accentColor} mb-16 uppercase tracking-[0.3em]`}>Terminal Sector: {currentLevel}</p>

              {feedback && (
                <div className="bg-white/5 rounded-[60px] p-12 mb-16 border border-white/5 relative">
                  <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-8 py-2 bg-red-600 rounded-full text-[10px] font-black tracking-widest text-white uppercase shadow-lg">End-of-Run Report</div>
                  <h3 className="text-5xl font-orbitron text-white mb-8 uppercase tracking-tighter">{feedback.rank}</h3>
                  <p className="text-white/60 text-2xl leading-relaxed italic font-light">"{feedback.comment}"</p>
                </div>
              )}

              <div className="flex gap-8">
                <button onClick={() => { setCurrentLevel(1); setTotalScore(0); prepareLevel(1); }} className="flex-1 py-10 rounded-full bg-white text-black font-black text-4xl font-orbitron hover:scale-[1.02] transition-all">RESTART</button>
                <button onClick={initializeTheme} className="flex-1 py-10 rounded-full border-2 border-white/10 text-white font-black text-4xl font-orbitron hover:bg-white/5 transition-all">ABORT</button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer Info */}
      <footer className="h-16 bg-black/90 backdrop-blur-2xl flex items-center justify-between px-16 border-t border-white/10 text-[11px] font-black text-white/30 tracking-[0.4em] uppercase">
        <div className="flex gap-16">
          <span><i className="fas fa-brain mr-3 text-cyan-400"></i>AI: GEMINI-3-FLASH</span>
          <span><i className="fas fa-microchip mr-3 text-purple-500"></i>CAMPAIGN ACTIVE</span>
        </div>
        <div className="flex items-center gap-6">
           <span className={`${isFrenzy ? 'text-yellow-400 animate-pulse' : ''}`}>Link Status: {gameState === 'PLAYING' ? 'NOMINAL' : 'IDLE'}</span>
           <div className={`w-3 h-3 rounded-full ${gameState === 'PLAYING' ? 'bg-green-500 shadow-[0_0_10px_rgba(34,197,94,0.8)]' : 'bg-slate-700'}`}></div>
        </div>
      </footer>

      <style>{`
        @keyframes float {
          0% { transform: translateY(0) scale(1); opacity: 1; }
          100% { transform: translateY(-120px) scale(1.6); opacity: 0; }
        }
      `}</style>
    </div>
  );
};

export default App;
