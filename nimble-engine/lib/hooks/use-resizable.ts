'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

interface ResizableOptions {
  initial: number;
  min?: number;
  max?: number;
  direction: 'horizontal' | 'vertical';
  invert?: boolean;
}

export function useResizable({ initial, min = 80, max = 800, direction, invert = false }: ResizableOptions) {
  const [size, setSize] = useState(initial);
  const dragRef = useRef({ active: false, startPos: 0, startSize: 0 });

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragRef.current = {
      active: true,
      startPos: direction === 'horizontal' ? e.clientX : e.clientY,
      startSize: size,
    };
    document.body.style.cursor = direction === 'horizontal' ? 'col-resize' : 'row-resize';
    document.body.style.userSelect = 'none';
    document.body.style.pointerEvents = 'none';
  }, [size, direction]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current.active) return;
      const delta = direction === 'horizontal'
        ? e.clientX - dragRef.current.startPos
        : e.clientY - dragRef.current.startPos;
      // Sağdaki/alttaki paneller tutamak kendilerinden önce geldiği için ters büyür
      const newSize = Math.min(max, Math.max(min, dragRef.current.startSize + (invert ? -delta : delta)));
      setSize(newSize);
    };

    const onUp = () => {
      if (dragRef.current.active) {
        dragRef.current.active = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        document.body.style.pointerEvents = '';
      }
    };

    document.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [min, max, direction, invert]);

  return { size, onMouseDown, setSize };
}
