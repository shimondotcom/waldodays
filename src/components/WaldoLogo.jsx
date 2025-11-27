import React from 'react';

export default function WaldoLogo({ size = 'md', showText = true }) {
  const sizes = {
    sm: { icon: 'w-7 h-7', text: 'text-base' },
    md: { icon: 'w-8 h-8', text: 'text-lg' },
    lg: { icon: 'w-10 h-10', text: 'text-xl' },
  };

  const { icon, text } = sizes[size] || sizes.md;

  return (
    <div className="flex items-center gap-2">
      {/* Hexagon with pin icon */}
      <svg className={icon} viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
        {/* Hexagon */}
        <path 
          d="M50 0L93.3 25V75L50 100L6.7 75V25L50 0Z" 
          fill="#E53935"
        />
        {/* Pin circle */}
        <circle cx="50" cy="35" r="12" fill="white"/>
        {/* Pin stem */}
        <rect x="47" y="45" width="6" height="30" fill="white"/>
      </svg>
      
      {showText && (
        <span className={`font-bold text-gray-900 tracking-tight ${text}`}>WALDO</span>
      )}
    </div>
  );
}