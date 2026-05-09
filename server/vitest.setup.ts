// Vitest global setup. Runs once before any test file.
// Job: lock test env vars and proactively scrub anything that might leak
// production credentials (esp. MONGODB_URI) into a test process.

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-do-not-use-in-prod';
process.env.JWT_EXPIRES_IN = '1h';

// Hard guard: tests must never connect to the real database. We strip the
// production URI even if some module path accidentally loaded .env. The
// in-memory mongo server provides its own URI per-suite via getUri().
delete process.env.MONGODB_URI;
