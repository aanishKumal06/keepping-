import { checkUrl } from '../../shared/ping-core.js';

export async function onRequestGet({ request }) {
  const params = new URL(request.url).searchParams;
  const result = await checkUrl(params.get('url') || '', params.get('timeout'));
  return new Response(JSON.stringify(result), {
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}
