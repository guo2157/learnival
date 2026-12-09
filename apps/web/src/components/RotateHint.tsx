/** 仅在触屏设备竖屏时显示（由 CSS 媒体查询控制） */
export function RotateHint() {
  return (
    <div className="rotate-hint" aria-live="polite">
      <div className="rotate-icon">📱</div>
      <p>请把平板横过来</p>
    </div>
  );
}
