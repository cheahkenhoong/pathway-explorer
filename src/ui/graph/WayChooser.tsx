/** The first "Add next stage": three ways to explore. */
export function WayChooser({ onFind, onPick, onBuild }: { onFind: () => void; onPick: () => void; onBuild: () => void }) {
  const ways: { key: string; icon: string; title: string; blurb: string; onClick: () => void; ribbon?: string }[] = [
    { key: 'find', icon: '🔍', title: 'Find', blurb: 'Type a field, university or course', onClick: onFind },
    { key: 'pick', icon: '🎯', title: 'Pick and Choose', blurb: 'Browse by field of study or by university', onClick: onPick, ribbon: 'Popular' },
    { key: 'build', icon: '🧱', title: 'Build', blurb: 'Add your path one stage at a time', onClick: onBuild },
  ];
  return (
    <div className="way-chooser">
      <h4 className="way-chooser__title">How would you like to explore?</h4>
      {ways.map((w) => (
        <button key={w.key} type="button" className={`way-chooser__card${w.ribbon ? ' way-chooser__card--ribbon' : ''}`} onClick={w.onClick}>
          <span className="way-chooser__icon" aria-hidden="true">
            {w.icon}
          </span>
          <span className="way-chooser__text">
            <strong>{w.title}</strong>
            <small>{w.blurb}</small>
          </span>
          <span className="way-chooser__chevron" aria-hidden="true">
            ›
          </span>
          {w.ribbon && <span className="way-chooser__ribbon">{w.ribbon}</span>}
        </button>
      ))}
    </div>
  );
}
