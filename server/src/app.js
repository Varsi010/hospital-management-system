'use strict';

const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const { config } = require('./config/env');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error-handler');

// Log method/path/status only - never query strings (may contain patient search terms).
morgan.token('path-only', (req) => req.originalUrl.split('?')[0]);

function createApp() {
  const app = express();
  if (config.trustProxy) app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          // Only force HTTPS sub-resources when actually served over HTTPS.
          upgradeInsecureRequests: config.session.cookieSecure ? [] : null,
        },
      },
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        // Same-origin requests and tools such as Postman send no Origin header.
        if (!origin || config.clientOrigins.includes(origin)) return callback(null, true);
        return callback(null, false);
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));
  app.use(cookieParser());
  if (!config.isTest) app.use(morgan(':method :path-only :status :response-time ms'));

  app.use('/api', apiRoutes);
  app.use('/api', notFound);

  // Optional: serve the production React build from the same port.
  if (config.serveClient && fs.existsSync(config.clientDistDir)) {
    app.use(express.static(config.clientDistDir));
    app.get('*', (req, res) => res.sendFile(path.join(config.clientDistDir, 'index.html')));
  }

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
