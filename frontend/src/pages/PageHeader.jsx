export default function PageHeader({ description, id, title }) {
  return (
    <header className="page-header">
      <h1 id={id}>{title}</h1>
      {description && <p>{description}</p>}
    </header>
  );
}
