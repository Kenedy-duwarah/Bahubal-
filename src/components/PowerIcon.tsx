import React from 'react';
import {
  Activity,
  Flame,
  HeartPulse,
  Shield,
  Snowflake,
  Sparkles,
  Swords,
  Wind,
  Zap,
  Bomb,
} from 'lucide-react';
import type { PowerId } from '../game/types';

interface PowerIconProps {
  id: PowerId;
  className?: string;
}

export const PowerIcon: React.FC<PowerIconProps> = ({ id, className = 'h-5 w-5' }) => {
  switch (id) {
    case 'mega_bomb':
      return <Bomb className={className} />;
    case 'freeze':
      return <Snowflake className={className} />;
    case 'thunder':
      return <Zap className={className} />;
    case 'shadow_dash':
      return <Wind className={className} />;
    case 'iron_shield':
      return <Shield className={className} />;
    case 'health_boost':
      return <HeartPulse className={className} />;
    case 'rage_mode':
      return <Flame className={className} />;
    case 'earthquake':
      return <Activity className={className} />;
    case 'speed_burst':
      return <Sparkles className={className} />;
    case 'counter_master':
      return <Swords className={className} />;
  }
};
