import React from 'react';

interface AudioVisualizerProps {
  isActive: boolean;
  audioLevel: number; // Expecting raw RMS (0-1), will be boosted internally
  minHeight?: number;
  maxHeight?: number;
  barCount?: number;
}

const AudioVisualizer: React.FC<AudioVisualizerProps> = ({
  isActive,
  audioLevel,
  minHeight = 8,
  maxHeight = 64,
  barCount = 7
}) => {
  // Boost the raw RMS signal significantly for better visual response
  // RMS for speech is often very low (0.01-0.1 range)
  const boostedLevel = Math.min(1, audioLevel * 8);

  return (
    <div className="flex items-center justify-center gap-1.5 h-20 transition-opacity duration-300">
      {Array.from({ length: barCount }).map((_, i) => {
        const center = Math.floor(barCount / 2);
        const distanceFromCenter = Math.abs(i - center);
        
        // Sensitivity curve: Center bars react more to volume than outer bars
        // This creates a nice wave shape
        const sensitivity = 1 - (distanceFromCenter * 0.25); 
        
        // Calculate dynamic height
        // We add a tiny bit of noise floor so it feels "alive" even at low volumes if active
        const effectiveLevel = Math.max(0, boostedLevel * sensitivity);
        const normalizedHeight = Math.min(1, effectiveLevel);
        
        const height = isActive 
            ? minHeight + (normalizedHeight * (maxHeight - minHeight))
            : minHeight;

        // Dynamic Color Calculation (HSL)
        // Shift from Indigo (240) to Rose (340) based on intensity
        const baseHue = 240; 
        const targetHue = 340; 
        const hue = baseHue + (normalizedHeight * (targetHue - baseHue));
        
        // Dynamic Lightness/Saturation
        // Louder = Brighter and more saturated
        const lightness = 60 + (normalizedHeight * 10); // 60% -> 70%
        
        const colorStyle = isActive 
            ? `hsl(${hue}, 90%, ${lightness}%)` 
            : '#cbd5e1'; // slate-300

        const shadowStyle = isActive
            ? `0 0 ${normalizedHeight * 15}px ${colorStyle}`
            : 'none';

        return (
          <div
            key={i}
            className={`w-2.5 rounded-full transition-all duration-75 ease-out`}
            style={{
              height: `${height}px`,
              backgroundColor: colorStyle,
              boxShadow: shadowStyle,
              opacity: isActive ? 1 : 0.4
            }}
          />
        );
      })}
    </div>
  );
};

export default AudioVisualizer;