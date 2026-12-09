import type { ReactElement } from 'react';
import type { ShapeKind } from '@learnival/content';

export interface ShapeSvgProps {
  kind: ShapeKind;
  size?: number;
  fill?: string;
  stroke?: string;
  dashed?: boolean;
}

/** viewBox 100×100 的 SVG 形状，全部代码绘制，无版权问题 */
export function ShapeSvg({ kind, size = 100, fill = 'none', stroke = 'none', dashed = false }: ShapeSvgProps) {
  const common = {
    fill,
    stroke,
    strokeWidth: dashed ? 6 : 4,
    strokeDasharray: dashed ? '14 10' : undefined,
    strokeLinejoin: 'round' as const,
  };
  let shape: ReactElement;
  switch (kind) {
    case 'circle':
      shape = <circle cx={50} cy={50} r={42} {...common} />;
      break;
    case 'square':
      shape = <rect x={10} y={10} width={80} height={80} rx={4} {...common} />;
      break;
    case 'triangle':
      shape = <polygon points="50,8 93,88 7,88" {...common} />;
      break;
    case 'rectangle':
      shape = <rect x={4} y={25} width={92} height={50} rx={4} {...common} />;
      break;
    case 'parallelogram':
      shape = <polygon points="28,25 96,25 72,75 4,75" {...common} />;
      break;
  }
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ overflow: 'visible' }}>
      {shape}
    </svg>
  );
}
