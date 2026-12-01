// Los enlaces antiguos de la feria ahora abren el MVP vigente.
const openMvp = () => new Response(null, {
  status: 307,
  headers: { Location: '/product', 'Cache-Control': 'no-store' },
});

export const GET = openMvp;
export const HEAD = openMvp;
