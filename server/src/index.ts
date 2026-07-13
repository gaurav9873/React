import type { Server } from 'node:http';
import { createApp } from './app.ts';
import { assertDatabaseConnection, pool } from './config/db.ts';
import { env } from './config/env.ts';

/**
 * FAIL FAST: prove the database is reachable *before* we start accepting traffic.
 *
 * A server that binds its port with a dead database is worse than a server that never
 * starts. It passes the orchestrator's "is the port open?" check, gets marked healthy, has
 * traffic routed to it — and then 500s every single request. The deploy looks green while
 * the site is down. Crashing at boot instead means the rollout stalls, the previous
 * (working) version keeps serving, and someone gets paged with an unambiguous cause.
 */
async function bootstrap(): Promise<void> {
  try {
    await assertDatabaseConnection();
    console.log(`✓ connected to MySQL at ${env.DB_HOST}:${env.DB_PORT}/${env.DB_NAME}`);
  } catch (error) {
    console.error('✗ could not connect to MySQL. Is it running, and is server/.env correct?');
    console.error(error);
    process.exit(1);
  }

  const app = createApp();
  const server: Server = app.listen(env.PORT, () => {
    console.log(`✓ ShopSphere API listening on http://localhost:${env.PORT}/api`);
    console.log(`  environment: ${env.NODE_ENV}, allowing origin ${env.CLIENT_ORIGIN}`);
  });

  registerShutdownHandlers(server);
}

/**
 * GRACEFUL SHUTDOWN — why this is not optional in a container.
 *
 * When Kubernetes (or Docker, or ECS, or your process manager) wants to stop a container, it
 * sends SIGTERM and starts a clock. If you ignore the signal, you get SIGKILL a few seconds
 * later — an instant, uninterruptible death. Every request in flight at that moment simply
 * disappears: the client sees a socket reset, not a response.
 *
 * That is bad enough for a GET. For this app it can be *worse than an error*: a checkout is
 * mid-transaction, having already decremented stock. SIGKILL leaves InnoDB to roll it back on
 * the connection's death — usually fine — but the customer never learns whether their order
 * exists, and any non-transactional side effect (a charge, an email) is stranded halfway.
 *
 * And this happens on *every deploy*, not just on crashes. Rolling deploys, autoscaling,
 * node draining, and spot-instance reclamation all shut containers down constantly. Without
 * this handler, every deploy silently 502s a slice of your live traffic.
 *
 * The sequence below is the standard one:
 *   1. Stop accepting NEW connections (`server.close()`) — the load balancer's next health
 *      check fails and it stops routing to us, while existing requests keep running.
 *   2. Let in-flight requests finish and respond.
 *   3. Drain the connection pool so MySQL is not left holding open sockets.
 *   4. Exit — with a hard timeout, because a wedged request must not block the shutdown
 *      forever (SIGKILL would just do it for us, less gracefully).
 */
function registerShutdownHandlers(server: Server): void {
  let shuttingDown = false;

  const shutdown = (signal: string): void => {
    // A second Ctrl-C should not start a second shutdown; it should mean "I am impatient".
    if (shuttingDown) {
      console.warn(`\n${signal} received again — exiting immediately.`);
      process.exit(1);
    }
    shuttingDown = true;
    console.log(`\n${signal} received — shutting down gracefully...`);

    // The backstop. If a long-running query or a leaked handle keeps the process alive, we
    // exit anyway rather than hanging until the orchestrator's SIGKILL.
    const forceExit = setTimeout(() => {
      console.error('✗ graceful shutdown timed out after 10s — forcing exit.');
      process.exit(1);
    }, 10_000);
    // Do not let this timer itself be the thing keeping the event loop alive.
    forceExit.unref();

    server.close((closeError) => {
      if (closeError) {
        console.error('✗ error while closing the HTTP server:', closeError);
      }

      pool
        .end()
        .then(() => {
          console.log('✓ HTTP server closed and MySQL pool drained. Bye.');
          process.exit(0);
        })
        .catch((poolError: unknown) => {
          console.error('✗ error draining the MySQL pool:', poolError);
          process.exit(1);
        });
    });
  };

  // SIGTERM: the orchestrator. SIGINT: a human pressing Ctrl-C. Same handling.
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));

  // A promise rejection nobody handled means our code has a hole in it. Logging and staying
  // alive in an unknown state is how you get subtly corrupt data; crash, and let the
  // orchestrator restart a clean process.
  process.on('unhandledRejection', (reason) => {
    console.error('✗ unhandled promise rejection:', reason);
    shutdown('unhandledRejection');
  });

  process.on('uncaughtException', (error) => {
    console.error('✗ uncaught exception:', error);
    shutdown('uncaughtException');
  });
}

void bootstrap();
