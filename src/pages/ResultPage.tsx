import { Link, useNavigate, useParams } from 'react-router-dom';
import { useResults } from '../hooks/useResults';
import ResultReport from '../components/ResultReport';
import { Card } from '../components/ui';

export default function ResultPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { results, loading } = useResults();
  const result = results.find((r) => r.id === id);

  if (loading) return <p className="text-slate-500">Učitavanje…</p>;
  if (!result)
    return (
      <Card>
        <p className="text-slate-700">Rezultat nije pronađen. Moguće je da je izbrisan.</p>
        <Link to="/history" className="btn-secondary mt-4">
          Istorija testiranja
        </Link>
      </Card>
    );
  return (
    <div className="space-y-4">
      <button className="no-print text-sm font-medium text-sky-700 hover:underline" onClick={() => navigate(-1)}>
        ← Nazad
      </button>
      <ResultReport result={result} history={results} onRetry={() => navigate(`/test/${result.type}`)} />
    </div>
  );
}
