import React, { useCallback, useState, useRef } from 'react';
import { cn } from "@/lib/utils";

export default function PullToRefresh({ onRefresh, children, enabled = true }) {
  const [pulling, setPulling] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const startY = useRef(0);
  const currentY = useRef(0);
  const contentRef = useRef(null);

  const handleTouchStart = useCallback((e) => {
    if (!enabled || contentRef.current?.scrollTop !== 0) return;
    startY.current = e.touches[0].clientY;
    setPulling(true);
  }, [enabled]);

  const handleTouchMove = useCallback((e) => {
    if (!pulling || !enabled) return;
    currentY.current = e.touches[0].clientY;
    const diff = currentY.current - startY.current;
    if (diff > 0 && contentRef.current?.scrollTop === 0) {
      e.preventDefault();
    }
  }, [pulling, enabled]);

  const handleTouchEnd = useCallback(async () => {
    if (!pulling || !enabled) return;
    const diff = currentY.current - startY.current;
    
    if (diff > 100) {
      setRefreshing(true);
      try {
        await onRefresh?.();
      } finally {
        setRefreshing(false);
      }
    }
    
    setPulling(false);
    startY.current = 0;
    currentY.current = 0;
  }, [pulling, enabled, onRefresh]);

  return (
    <div
      ref={contentRef}
      className={cn("overflow-y-auto h-full", !enabled && "touch-none")}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      {refreshing && (
        <div className="flex justify-center py-4">
          <div className="w-6 h-6 border-2 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
        </div>
      )}
      {children}
    </div>
  );
}