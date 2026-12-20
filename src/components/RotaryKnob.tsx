import React, { useRef } from "react";

interface RotaryKnobProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  accentColor?: string;
  size?: number;
  formatValue?: (val: number) => string;
  onChange: (next: number) => void;
}

export const RotaryKnob: React.FC<RotaryKnobProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  unit = "",
  accentColor = "#ff9f1c",
  size = 58,
  formatValue,
  onChange,
}) => {
  const dragRef = useRef<{ startY: number; startX: number; startVal: number } | null>(null);
  const safeVal = Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : min;
  const norm = max > min ? (safeVal - min) / (max - min) : 0;

  // Sweep from -135deg to +135deg (270deg total arc)
  const startAngle = -135;
  const currentAngle = startAngle + norm * 270;

  const r = size * 0.39;
  const cx = size / 2;
  const cy = size / 2;

  const polarToCartesian = (angleDeg: number, radius: number) => {
    const rad = ((angleDeg - 90) * Math.PI) / 180.0;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  const describeArc = (a0: number, a1: number, radius: number) => {
    if (Math.abs(a1 - a0) < 0.5) return "";
    const p0 = polarToCartesian(a0, radius);
    const p1 = polarToCartesian(a1, radius);
    const largeArc = a1 - a0 > 180 ? 1 : 0;
    return `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  };

  const quantize = (raw: number) => {
    const clamped = Math.max(min, Math.min(max, raw));
    if (!step || step <= 0) return clamped;
    const snapped = Math.round((clamped - min) / step) * step + min;
    const decimals = step < 0.01 ? 3 : step < 0.1 ? 2 : step < 1 ? 1 : 0;
    return Number(Math.max(min, Math.min(max, snapped)).toFixed(decimals));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      startY: e.clientY,
      startX: e.clientX,
      startVal: safeVal,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const dy = dragRef.current.startY - e.clientY;
    const dx = e.clientX - dragRef.current.startX;
    const deltaNorm = (dy + dx * 0.45) / 135;
    const next = quantize(dragRef.current.startVal + deltaNorm * (max - min));
    if (next !== safeVal) {
      onChange(next);
    }
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const dir = e.deltaY < 0 ? 1 : -1;
    const delta = (max - min) * 0.04 * dir;
    onChange(quantize(safeVal + delta));
  };

  const pointerTip = polarToCartesian(currentAngle, r * 0.66);
  const pointerBase = polarToCartesian(currentAngle, r * 0.22);

  const displayStr = formatValue
    ? formatValue(safeVal)
    : `${step < 1 ? safeVal.toFixed(step < 0.1 ? 2 : 1) : Math.round(safeVal)}${unit}`;

  return (
    <div
      className="hw-knob-cell"
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onWheel={handleWheel}
      role="slider"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={safeVal}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowUp" || e.key === "ArrowRight") {
          e.preventDefault();
          onChange(quantize(safeVal + (step || (max - min) * 0.02)));
        } else if (e.key === "ArrowDown" || e.key === "ArrowLeft") {
          e.preventDefault();
          onChange(quantize(safeVal - (step || (max - min) * 0.02)));
        }
      }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="hw-knob-svg">
        {/* Background track arc */}
        <path
          d={describeArc(-135, 135, r)}
          fill="none"
          stroke="rgba(255,255,255,0.11)"
          strokeWidth={3.5}
          strokeLinecap="round"
        />
        {/* Active LED arc */}
        {norm > 0.005 && (
          <path
            d={describeArc(-135, currentAngle, r)}
            fill="none"
            stroke={accentColor}
            strokeWidth={3.8}
            strokeLinecap="round"
            style={{ filter: `drop-shadow(0 0 5px ${accentColor}88)` }}
          />
        )}
        {/* Anodized Aluminum Cap */}
        <circle
          cx={cx}
          cy={cy}
          r={r * 0.76}
          fill="url(#knobGrad)"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth={1.2}
        />
        {/* Indicator line */}
        <line
          x1={pointerBase.x}
          y1={pointerBase.y}
          x2={pointerTip.x}
          y2={pointerTip.y}
          stroke={accentColor}
          strokeWidth={2.4}
          strokeLinecap="round"
        />
        <defs>
          <linearGradient id="knobGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#2a3140" />
            <stop offset="100%" stopColor="#12161f" />
          </linearGradient>
        </defs>
      </svg>
      <div className="hw-knob-val" style={{ color: accentColor }}>
        {displayStr}
      </div>
      <div className="hw-knob-lbl">{label}</div>
    </div>
  );
};
