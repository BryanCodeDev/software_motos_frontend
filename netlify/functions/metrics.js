const handler = async (_event, _context) => {
  const uptime = process.uptime();
  const mem = process.memoryUsage();
  const payload = {
    service: 'emergency-id-frontend',
    status: 'ok',
    node_version: process.version,
    platform: process.platform,
    uptime_seconds: Math.floor(uptime),
    memory: {
      rss: Math.round(mem.rss / 1024 / 1024),
      heap_total: Math.round(mem.heapTotal / 1024 / 1024),
      heap_used: Math.round(mem.heapUsed / 1024 / 1024),
      external: Math.round(mem.external / 1024 / 1024),
    },
    timestamp: new Date().toISOString(),
  };

  return {
    statusCode: 200,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
    body: JSON.stringify(payload),
  };
};

export { handler };
