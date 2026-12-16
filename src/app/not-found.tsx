import Link from "next/link";

export default function NotFound() {
  return (
    <div className="narrow">
      <div className="empty">
        <h3>Página não encontrada</h3>
        <p className="muted small">O endereço pode estar errado ou a página mudou.</p>
        <Link className="btn cta" href="/">
          Ver trends
        </Link>
      </div>
    </div>
  );
}
