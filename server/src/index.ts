// Production entry point. Loads env, connects to MongoDB, binds Socket.IO,
// and starts the HTTP server. The Express app definition lives in app.ts so
// tests can import it without triggering DB connect / port binding.
import http from 'http';

import dotenv from 'dotenv';
dotenv.config();

import app from './app';
import connectDB from './config/db';
import { initSocketIO } from './sockets';
import { initialize as initializeMockupPresence } from './sockets/mockupPresence';
import { logger } from './utils/logger';

const port = process.env.PORT || 5001;

const httpServer = http.createServer(app);
const io = initSocketIO(httpServer);
// Make the Socket.IO instance reachable from Express handlers via req.app.get('io').
// Lets profile-update controllers broadcast room events without a separate singleton module.
app.set('io', io);

// Boot order matters: the mockup factory queries Building / Classroom
// collections, so DB must be connected before initialize() runs.
// HTTP listener can spin up in parallel — the factory's first run takes
// well under a second and only touches in-memory state.
void (async () => {
  await connectDB();
  await initializeMockupPresence();
})();

httpServer.listen(port, () => {
  logger.info('server', `Server is running at http://localhost:${port}`);
});
