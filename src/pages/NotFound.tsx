import { Link } from 'react-router-dom';

export default function NotFound() {
  return (
    <div className="py-20 text-center">
      <h1 className="text-3xl font-bold text-slate-900">Stranica nije pronađena</h1>
      <Link to="/" className="btn-primary mt-6">
        Na dashboard
      </Link>
    </div>
  );
}
