/** Liveness probe for Docker and Nginx. Does not call the API. */
export function GET() {
  return Response.json({ status: 'ok' });
}
