/** 车头（朝左行驶），代码绘制 SVG，无版权问题 */
export function Engine() {
  return (
    <svg className="ct-engine" width={170} height={190} viewBox="0 0 170 190" aria-hidden="true">
      {/* 烟囱 */}
      <rect x={26} y={34} width={26} height={44} rx={4} fill="#5a5a72" />
      <rect x={20} y={26} width={38} height={14} rx={6} fill="#3b3b58" />
      {/* 锅炉 */}
      <rect x={8} y={74} width={104} height={74} rx={18} fill="#ff6b6b" />
      <circle cx={22} cy={111} r={10} fill="#ffe066" stroke="#3b3b58" strokeWidth={3} />
      {/* 驾驶室 */}
      <rect x={96} y={30} width={66} height={118} rx={12} fill="#e8505b" />
      <rect x={90} y={22} width={78} height={16} rx={8} fill="#3b3b58" />
      <rect x={110} y={50} width={38} height={36} rx={8} fill="#cdeeff" stroke="#3b3b58" strokeWidth={3} />
      {/* 排障器 */}
      <polygon points="0,148 18,126 18,148" fill="#3b3b58" />
      {/* 车轮 */}
      <g className="ct-wheel-g">
        <circle cx={40} cy={160} r={20} fill="#3b3b58" />
        <circle cx={40} cy={160} r={7} fill="#ffe066" />
        <circle cx={88} cy={160} r={20} fill="#3b3b58" />
        <circle cx={88} cy={160} r={7} fill="#ffe066" />
        <circle cx={136} cy={160} r={20} fill="#3b3b58" />
        <circle cx={136} cy={160} r={7} fill="#ffe066" />
      </g>
    </svg>
  );
}
