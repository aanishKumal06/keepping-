import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import WebsiteForm from '../components/WebsiteForm.jsx';

export default function AddWebsite() {
  const { websites, settings, addWebsite, toast } = useApp();
  const navigate = useNavigate();

  const handleSubmit = (data) => {
    const site = addWebsite(data);
    toast(`${site.name} saved${site.monitoring ? ' — monitoring started' : ''}.`, 'success');
    navigate('/websites');
  };

  return (
    <div className="page page-narrow">
      <PageHeader label="Add website" lines={['A new address,', 'the same rhythm.']}>
        <p className="lead">Add a website and KeeppingUpdate will request it on an alternating schedule.</p>
      </PageHeader>
      <section className="panel">
        <WebsiteForm
          initial={{ monitoring: settings.defaultMonitoring, sequence: settings.defaultSequence }}
          existingUrls={websites.map((w) => w.url)}
          submitLabel="Save Website"
          onSubmit={handleSubmit}
        />
      </section>
    </div>
  );
}
