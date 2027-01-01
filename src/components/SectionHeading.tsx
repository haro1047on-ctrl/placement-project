export default function SectionHeading({
  number,
  kicker,
  title,
  easyWords,
}: {
  number: string;
  kicker: string;
  title: string;
  easyWords: string;
}) {
  return (
    <div className="section-head">
      <p className="kicker">
        Section {number} · {kicker}
      </p>
      <h1>{title}</h1>
      <p className="easy-words">
        <span className="easy-label">In easy words</span>
        {easyWords}
      </p>
    </div>
  );
}
