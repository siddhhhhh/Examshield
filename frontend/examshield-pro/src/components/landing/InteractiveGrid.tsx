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
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const [cells, setCells] = useState<GridCell[]>([]);

  useEffect(() => {
    const gridSize = 12;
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
      className="absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0 grid grid-cols-12 grid-rows-12 gap-px opacity-[0.15]">
        {cells.map((cell) => {
          const distance = Math.sqrt(
            Math.pow(cell.x - mousePos.x, 2) + Math.pow(cell.y - mousePos.y, 2)
          );
          const intensity = Math.max(0, 1 - distance / 25);

          return (
            <motion.div
              key={cell.id}
              className="rounded-sm"
              animate={{
                backgroundColor: `hsl(var(--primary) / ${intensity * 0.5})`,
                scale: 1 + intensity * 0.1,
              }}
              transition={{ duration: 0.2 }}
            />
          );
        })}
      </div>
    </div>
  );
};
