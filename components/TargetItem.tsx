
import React, { useEffect, useState } from 'react';
import { Target } from '../types';

interface TargetItemProps {
  target: Target;
  themeEmoji: string;
  onClick: (id: number, points: number, type: string) => void;
}

const TargetItem: React.FC<TargetItemProps> = ({ target, themeEmoji, onClick }) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setIsVisible(true), 10);
    return () => clearTimeout(timeout);
  }, []);

  const getEmoji = () => {
    switch(target.type) {
      case 'BOMB': return '💣';
      case 'BONUS': return '🌟';
      case 'TANK': return '👾';
      case 'FREEZE': return '❄️';
      case 'GHOST': return '👻';
      case 'SHIELD': return '🛡️';
      default: return themeEmoji;
    }
  };

  const getStyles = () => {
    let base = "absolute transition-all transform select-none cursor-crosshair flex items-center justify-center ";
    
    if (target.type === 'GHOST') {
      base += "animate-[pulse_1s_infinite] ";
    }
    
    return base;
  };

  const getContainerStyle = () => {
    switch(target.type) {
      case 'BOMB': return 'drop-shadow-[0_0_15px_rgba(239,68,68,0.8)] animate-pulse';
      case 'BONUS': return 'drop-shadow-[0_0_15px_rgba(234,179,8,1)] scale-110';
      case 'TANK': return 'drop-shadow-[0_0_20px_rgba(168,85,247,0.8)]';
      case 'FREEZE': return 'drop-shadow-[0_0_15px_rgba(59,130,246,0.8)]';
      case 'SHIELD': return 'drop-shadow-[0_0_15px_rgba(34,197,94,0.8)]';
      default: return 'drop-shadow-lg';
    }
  };

  const getPointColor = () => {
    if (target.points < 0) return 'text-red-500';
    if (target.type === 'BONUS') return 'text-yellow-400';
    if (target.type === 'TANK') return 'text-purple-400';
    return 'text-white';
  };

  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick(target.id, target.points, target.type);
      }}
      className={`${getStyles()} ${isVisible ? 'opacity-100 scale-100' : 'opacity-0 scale-0'}`}
      style={{
        left: `${target.x}%`,
        top: `${target.y}%`,
        width: `${target.size}px`,
        height: `${target.size}px`,
        fontSize: `${target.size * 0.7}px`,
        transitionDuration: '1.5s',
        transitionTimingFunction: 'linear',
        transform: isVisible ? `translate(${target.driftX}px, ${target.driftY}px)` : 'translate(0,0)'
      }}
    >
      <div className={`relative group ${getContainerStyle()}`}>
        <span className="filter">{getEmoji()}</span>
        
        {/* Point Badge */}
        <div className={`absolute -top-1 -right-1 flex items-center justify-center min-w-[24px] px-1 rounded-md bg-black/80 border border-white/20 z-10 pointer-events-none`}>
          <span className={`text-[10px] font-orbitron font-black leading-none ${getPointColor()}`}>
            {target.points > 0 ? `+${target.points}` : target.points}
          </span>
        </div>

        {/* HP Bar for Tank */}
        {target.type === 'TANK' && (
          <div className="absolute -bottom-2 left-0 w-full h-1.5 bg-black/40 rounded-full overflow-hidden border border-white/20">
            <div 
              className="h-full bg-purple-500 transition-all duration-200" 
              style={{ width: `${(target.hp / 3) * 100}%` }}
            />
          </div>
        )}

        {/* Dynamic Glow */}
        <div className={`absolute inset-0 rounded-full border-2 ${target.type === 'BOMB' ? 'border-red-500 animate-ping' : 'border-white/20'} scale-125 opacity-0 group-hover:opacity-100 transition-opacity`}></div>
      </div>
    </button>
  );
};

export default TargetItem;
