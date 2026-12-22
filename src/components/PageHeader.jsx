export default function PageHeader({ label, lines, children }) {
  return (
    <header className="page-header">
      <div className="eyebrow">
        <span>{label}</span>
        <hr />
      </div>
      <h1 className="display">
        {lines.map((line, i) => (
          <span key={i} className={i === lines.length - 1 ? 'display-last' : ''}>
            {line}
          </span>
        ))}
      </h1>
      {children && <div className="page-header-extra">{children}</div>}
    </header>
  );
}
