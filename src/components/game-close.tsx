export function GameClose({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="button button-secondary game-close" aria-label="Close" onClick={onClick}>
      <svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" shapeRendering="crispEdges">
        <path d="M3 3h2v2h2v2h2V5h2V3h2v2h-2v2H9v2h2v2h2v2h-2v-2H9V9H7v2H5v2H3v-2h2V9h2V7H5V5H3z" fill="currentColor" />
      </svg>
    </button>
  );
}
