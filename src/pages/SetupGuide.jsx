import PageHeader from '../components/PageHeader.jsx';

const REPO_URL = 'https://github.com/aanishKumal06/keepping-';

// Same steps as README.md. `code` is optional.
const GUIDE = [
  {
    title: 'Run it on your computer',
    steps: [
      {
        title: 'Get the code',
        text: 'You need Git and Node.js 20 or newer.',
        code: `git clone ${REPO_URL}.git my-keepping\ncd my-keepping\nnpm install`,
      },
      {
        title: 'Start it',
        text: 'Open http://localhost:8787. There are no accounts or keys to set up.',
        code: 'npm run dev:worker',
      },
    ],
  },
  {
    title: 'Deploy to Cloudflare',
    steps: [
      {
        title: 'Create the database',
        text: 'Paste the printed database_id into wrangler.jsonc, over YOUR_D1_DATABASE_ID.',
        code: 'npx wrangler login\nnpx wrangler d1 create keepping-state',
      },
      {
        title: 'Choose email alerts',
        text: 'With a domain on Cloudflare, turn on Email Routing, confirm your inbox there, and set ALERT_FROM in wrangler.jsonc. Without one, delete the send_email block from that file.',
      },
      {
        title: 'Deploy',
        text: 'It prints the address of your copy.',
        code: 'npm run deploy',
      },
      {
        title: 'Lock it',
        text: 'The app has no login, so anyone with the address can change your websites. In the Cloudflare dashboard, open Workers & Pages, your Worker, then Access. Select Protect this Worker behind Access, choose All traffic, and allow only your email.',
      },
      {
        title: 'Turn on alerts',
        text: 'Only for email alerts. Enter your confirmed inbox, then use Send test email in Settings.',
        code: 'npx wrangler secret put ALERT_TO',
      },
    ],
  },
  {
    title: 'Optional: Streamlit apps and backup requests',
    steps: [
      {
        title: 'Push the code to your own private repo',
        text: 'GitHub Actions opens Streamlit apps in a real browser, and reads your website list from this repo. Create an empty private repo first.',
        code: 'git remote set-url origin https://github.com/YOUR-USER/YOUR-REPO.git\ngit push -u origin main',
      },
      {
        title: 'Connect it',
        text: 'Set GITHUB_REPO in wrangler.jsonc to YOUR-USER/YOUR-REPO. Create a fine-grained GitHub token for that repo only, with Contents: Read and write, and paste it when asked. The list then comes from GitHub, so export your websites in Settings first and import them after.',
        code: 'npm run deploy\nnpx wrangler secret put GITHUB_TOKEN',
      },
    ],
  },
];

export default function SetupGuide() {
  return (
    <div className="page guide">
      <PageHeader label="Setup guide" lines={['Run your own copy,', 'then deploy it.']} />
      {GUIDE.map((part) => (
        <section key={part.title}>
          <h2>{part.title}</h2>
          <ol>
            {part.steps.map(({ title, text, code }) => (
              <li key={title}>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
                {code && (
                  <pre tabIndex={0} aria-label={`Commands: ${title}`}>
                    <code>{code}</code>
                  </pre>
                )}
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
