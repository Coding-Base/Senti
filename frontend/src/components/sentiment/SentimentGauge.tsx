import React from 'react';

interface SentimentGaugeProps {
  positive: number;
  neutral: number;
  negative: number;
  size?: number;
}

export const SentimentGauge: React.FC<SentimentGaugeProps> = ({
  positive,
  neutral,
  negative,
  size = 180,
}) => {
  const total = positive + neutral + negative;
  
  const posPct = total > 0 ? (positive / total) * 100 : 0;
  const neuPct = total > 0 ? (neutral / total) * 100 : 0;
  const negPct = total > 0 ? (negative / total) * 100 : 0;
  
  const netSentiment = total > 0 ? Math.round(((positive - negative) / total) * 100) : 0;
  const signedNetSentiment = netSentiment > 0 ? `+${netSentiment}%` : `${netSentiment}%`;
  const netColor = netSentiment > 0 ? 'text-emerald-400' : netSentiment < 0 ? 'text-rose-400' : 'text-slate-400';

  // Arc math with thinner, elegant stroke and larger inner clearance
  const radius = 52;
  const strokeWidth = 8;
  const circumference = 2 * Math.PI * radius;
  
  // Calculate stroke-dasharray offsets
  const posOffset = circumference - (posPct / 100) * circumference;
  const neuOffset = circumference - (neuPct / 100) * circumference;
  const negOffset = circumference - (negPct / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative" style={{ width: size, height: size }}>
        {/* SVG Circle Graph */}
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full transform -rotate-90"
        >
          {/* Base Background Track */}
          <circle
            cx="60"
            cy="60"
            r={radius}
            fill="transparent"
            stroke="var(--line)"
            strokeWidth={strokeWidth}
            opacity={0.7}
          />
          
          {/* Positive segment */}
          {posPct > 0 && (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="transparent"
              stroke="#10b981"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={posOffset}
              strokeLinecap="round"
              className="transition-all duration-1000 ease-out"
            />
          )}

          {/* Neutral segment */}
          {neuPct > 0 && (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="transparent"
              stroke="#94a3b8"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={neuOffset}
              className="transition-all duration-1000 ease-out"
              style={{
                transformOrigin: '60px 60px',
                transform: `rotate(${(posPct / 100) * 360}deg)`
              }}
            />
          )}

          {/* Negative segment */}
          {negPct > 0 && (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="transparent"
              stroke="#ef4444"
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={negOffset}
              className="transition-all duration-1000 ease-out"
              style={{
                transformOrigin: '60px 60px',
                transform: `rotate(${((posPct + neuPct) / 100) * 360}deg)`
              }}
            />
          )}
        </svg>
        
        {/* Inner Centered Label (Clean clearance without stroke collision) */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-2">
          <span className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-heading leading-none ${netColor}`}>
            {total > 0 ? signedNetSentiment : '0%'}
          </span>
          <span className="text-[10px] uppercase font-bold tracking-normal text-[var(--muted)] mt-1 text-center whitespace-nowrap">
            Net Sentiment
          </span>
        </div>
      </div>

      {/* Sentiment labels breakdown grid */}
      <div className="grid grid-cols-3 gap-4 mt-5 w-full text-center">
        <div>
          <div className="text-sm font-bold text-sentiment-pos">{Math.round(posPct)}%</div>
          <div className="text-xxs uppercase tracking-wider text-brand-muted">Pos</div>
        </div>
        <div className="border-x border-brand-border">
          <div className="text-sm font-bold text-sentiment-neu">{Math.round(neuPct)}%</div>
          <div className="text-xxs uppercase tracking-wider text-brand-muted">Neu</div>
        </div>
        <div>
          <div className="text-sm font-bold text-sentiment-neg">{Math.round(negPct)}%</div>
          <div className="text-xxs uppercase tracking-wider text-brand-muted">Neg</div>
        </div>
      </div>
    </div>
  );
};
