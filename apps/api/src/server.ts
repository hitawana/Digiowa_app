import { serve } from '@hono/node-server';

import { montar } from './config.ts';

const port = Number(process.env.PORT ?? 3333);
const { app } = await montar();

serve({ fetch: app.fetch, port, hostname: '0.0.0.0' }, (info) => {
  console.log(`api ouvindo em http://localhost:${info.port}`);
});
