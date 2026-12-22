import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Toasts from './components/Toasts.jsx';
import Dashboard from './pages/Dashboard.jsx';
import AddWebsite from './pages/AddWebsite.jsx';
import MyWebsites from './pages/MyWebsites.jsx';
import EditWebsite from './pages/EditWebsite.jsx';
import SetupGuide from './pages/SetupGuide.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="add" element={<AddWebsite />} />
          <Route path="websites" element={<MyWebsites />} />
          <Route path="websites/:id/edit" element={<EditWebsite />} />
          <Route path="settings" element={<Settings />} />
          <Route path="setup" element={<SetupGuide />} />
        </Route>
        <Route path="*" element={<Navigate to="/websites" replace />} />
      </Routes>
      <Toasts />
    </>
  );
}
