export default function SectionHeading({
  number,
  kicker,
  title,
  subtitle,
}: {
  number: string;
  kicker: string;
  title: string;
  subtitle: string;
}) {
  return (
    <div className="section-head">
      <p className="kicker">
        Section {number} · {kicker}
      </p>
      <h1>{title}</h1>
      <p className="subtitle">{subtitle}</p>
    </div>
  );
}
