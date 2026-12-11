import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import TestsPage from './pages/TestsPage';
import TestPage from './pages/TestPage';
import SessionPage from './pages/SessionPage';
import ResultPage from './pages/ResultPage';
import HistoryPage from './pages/HistoryPage';
import DemoPage from './pages/DemoPage';
import ReportPage from './pages/ReportPage';
import PrivacyPage from './pages/PrivacyPage';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="tests" element={<TestsPage />} />
        <Route path="test/:type" element={<TestPage />} />
        <Route path="session" element={<SessionPage />} />
        <Route path="results/:id" element={<ResultPage />} />
        <Route path="history" element={<HistoryPage />} />
        <Route path="demo" element={<DemoPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
