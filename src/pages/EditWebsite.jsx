import { Link, useNavigate, useParams } from 'react-router-dom';
import { useApp } from '../context/AppContext.jsx';
import PageHeader from '../components/PageHeader.jsx';
import WebsiteForm from '../components/WebsiteForm.jsx';

export default function EditWebsite() {
  const { id } = useParams();
  const { websites, updateWebsite, toast } = useApp();
  const navigate = useNavigate();
  const site = websites.find((w) => w.id === id);

  if (!site) {
    return (
      <div className="page page-narrow">
        <PageHeader label="Edit website" lines={['Not found.']} />
        <p className="muted">This website no longer exists.</p>
        <Link to="/websites" className="link-btn">
          ← Back to My Websites
        </Link>
      </div>
    );
  }

  const handleSubmit = (data) => {
    const sequenceChanged = data.sequence.join(',') !== site.sequence.join(',');
    updateWebsite(site.id, {
      ...data,
      // Keep the current position in the sequence unless its shape changed.
      ...(sequenceChanged && data.sequence.length !== site.sequence.length ? { currentIntervalIndex: null } : {}),
    });
    toast(`${data.name} updated.`, 'success');
    navigate('/websites');
  };

  return (
    <div className="page page-narrow">
      <PageHeader label="Edit website" lines={[site.name]} />
      <section className="panel">
        <WebsiteForm
          initial={site}
          existingUrls={websites.filter((w) => w.id !== site.id).map((w) => w.url)}
          submitLabel="Save Changes"
          onSubmit={handleSubmit}
          onCancel={() => navigate('/websites')}
        />
      </section>
    </div>
  );
}
