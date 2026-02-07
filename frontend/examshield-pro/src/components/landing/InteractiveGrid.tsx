import { useRef, useEffect, useState } from "react";
import { motion } from "framer-motion";

interface GridCell {
  id: string;
  x: number;
  y: number;
  active: boolean;
}

export const InteractiveGrid = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [mousePos, setMousePos] = useState({ x: 50, y: 50 });
  const [cells, setCells] = useState<GridCell[]>([]);

  useEffect(() => {
    const gridSize = 16; // Increased for finer detail
    const newCells: GridCell[] = [];
    for (let i = 0; i < gridSize; i++) {
      for (let j = 0; j < gridSize; j++) {
        newCells.push({
          id: `${i}-${j}`,
          x: (j / gridSize) * 100,
          y: (i / gridSize) * 100,
          active: false,
        });
      }
    }
    setCells(newCells);
  }, []);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setMousePos({
      x: ((e.clientX - rect.left) / rect.width) * 100,
      y: ((e.clientY - rect.top) / rect.height) * 100,
    });
  };

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className="absolute inset-0 overflow-hidden pointer-events-none"
    >
      <div className="absolute inset-0 grid grid-cols-16 grid-rows-16 gap-px opacity-[0.12]">
        {cells.map((cell) => {
          const distance = Math.sqrt(
            Math.pow(cell.x - mousePos.x, 2) + Math.pow(cell.y - mousePos.y, 2)
          );
          const intensity = Math.max(0, 1 - distance / 30);
          const hue = 162 + (distance / 100) * 40; // Dynamic color shift

          return (
            <motion.div
              key={cell.id}
              className="rounded-sm relative"
              animate={{
                backgroundColor: `hsl(${hue} 84% 39% / ${intensity * 0.6})`,
                scale: 1 + intensity * 0.15,
                boxShadow: intensity > 0.5 
                  ? `0 0 ${intensity * 20}px hsl(${hue} 84% 39% / ${intensity * 0.3})`
                  : 'none',
              }}
              transition={{ 
                duration: 0.3, 
                ease: "easeOut",
              }}
              style={{
                transformOrigin: "center",
              }}
            />
          );
        })}
      </div>
    </div>
  );
};
