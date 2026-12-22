export default function SequenceChips({ sequence, activeIndex = null }) {
  return (
    <div className="sequence" aria-label={`Interval sequence ${sequence.join(', ')} minutes`}>
      {sequence.map((min, i) => (
        <span key={i} className="sequence-item">
          <span className={`chip ${i === activeIndex ? 'chip-active' : ''}`}>{min}m</span>
          {i < sequence.length - 1 && <span className="sequence-arrow">→</span>}
        </span>
      ))}
      <span className="sequence-arrow">↺</span>
    </div>
  );
}
