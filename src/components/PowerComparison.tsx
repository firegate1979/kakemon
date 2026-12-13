export function PowerComparison({ recommended, power }: { recommended: number; power: number }) {
  const max = Math.max(recommended, power, 1);
  return (
    <div className="power-comparison">
      <div>
        <span>⭐ めやすパワー <b>{recommended}</b></span>
        <span className="power-comparison-track" aria-hidden="true"><i style={{ width: `${100 * recommended / max}%` }} /></span>
      </div>
      <div>
        <span>いまの チームパワー <b>{power}</b></span>
        <span className="power-comparison-track power-comparison-team" aria-hidden="true"><i style={{ width: `${100 * power / max}%` }} /></span>
      </div>
    </div>
  );
}
