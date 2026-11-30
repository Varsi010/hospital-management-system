'use strict';

/** Public, non-sensitive endpoints: health check and UI configuration. */
const router = require('express').Router();
const db = require('../../database/db');
const asyncHandler = require('../../utils/async-handler');
const { config } = require('../../config/env');

router.get(
  '/health',
  asyncHandler(async (req, res) => {
    let database = 'up';
    try {
      await db.raw('SELECT 1');
    } catch (err) {
      database = 'down';
    }
    const healthy = database === 'up';
    res.status(healthy ? 200 : 503).json({
      success: healthy,
      data: {
        status: healthy ? 'ok' : 'degraded',
        database,
        uptimeSeconds: Math.round(process.uptime()),
        time: new Date().toISOString(),
      },
    });
  })
);

router.get('/config', (req, res) => {
  res.json({
    success: true,
    data: {
      hospitalName: config.app.hospitalName,
      hospitalAddress: config.app.hospitalAddress,
      hospitalPhone: config.app.hospitalPhone,
      currencyCode: config.app.currencyCode,
      locale: config.app.locale,
      nearExpiryDays: config.app.nearExpiryDays,
      maxUploadMb: config.uploads.maxMb,
      sessionIdleMinutes: config.session.idleMinutes,
    },
  });
});

module.exports = router;
