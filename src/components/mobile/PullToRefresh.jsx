import React, { useRef, useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { t } from '@/lib/i18n';

export default function PullToRefresh({ onRefresh, children, pullingEnabled = true }) {
  const [pullingDistance, setPullingDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(0);
  const currentY = useRef(0);
  const containerRef = useRef(null);

  const handleTouchStart = (e) => {
    if (!pullingEnabled || refreshing) return;
    if (containerRef.current?.scrollTop !== 0) return;
    
    startY.current = e.touches[0].clientY;
  };

  const handleTouchMove = (e) => {
    if (!pullingEnabled || refreshing) return;
    
    currentY.current = e.touches[0].clientY;
    const diff = currentY.current - startY.current;
    
    if (diff > 0 && containerRef.current?.scrollTop === 0) {
      e.preventDefault();
      setPullingDistance(Math.min(diff * 0.5, 150));
    }
  };

  const handleTouchEnd = async () => {
    if (!pullingEnabled || refreshing) return;
    
    if (pullingDistance > 80) {
      setRefreshing(true);
      setPullingDistance(0);
      await onRefresh();
      setRefreshing(false);
    } else {
      setPullingDistance(0);
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: false });
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [pullingDistance, refreshing, onRefresh]);

  return (
    <div 
      ref={containerRef}
      className="relative overflow-y-auto h-full"
      style={{ touchAction: 'pan-y' }}
    >
      <div 
        className={cn(
          "flex items-center justify-center transition-opacity duration-200",
          pullingDistance > 0 ? "opacity-100" : "opacity-0"
        )}
        style={{ 
          height: pullingDistance,
          maxHeight: 150
        }}
      >
        <div className="text-gray-400 text-sm">
          {pullingDistance > 80 ? t('🔄 Release to refresh') : t('⬇️ Pull to refresh')}
        </div>
      </div>
      
      <div 
        className={cn(
          "transition-transform duration-200",
          refreshing ? "animate-pulse" : ""
        )}
      >
        {children}
      </div>
    </div>
  );
}