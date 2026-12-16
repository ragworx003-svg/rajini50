import './load-env.js';
import login from '../api/admin/login.js';
import logout from '../api/admin/logout.js';
import price from '../api/admin/price.js';
import orders from '../api/admin/orders.js';
import analytics from '../api/admin/analytics.js';
import createOrder from '../api/create-order.js';
import verifyPayment from '../api/verify-payment.js';
import bookPrice from '../api/book-price.js';

const routes = {
  '/api/admin/login': login,
  '/api/admin/logout': logout,
  '/api/admin/price': price,
  '/api/admin/orders': orders,
  '/api/admin/analytics': analytics,
  '/api/create-order': createOrder,
  '/api/verify-payment': verifyPayment,
  '/api/book-price': bookPrice
};

function adapt(res) {
  const wrapped = {
    status(code) {
      res.statusCode = code;
      return wrapped;
    },
    setHeader(name, value) {
      res.setHeader(name, value);
      return wrapped;
    },
    json(body) {
      if (!res.getHeader('Content-Type')) res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify(body));
    }
  };
  return wrapped;
}

function readJson(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return Promise.resolve({});
  return new Promise((resolveBody, reject) => {
    const chunks = [];
    req.on('data', chunk => chunks.push(chunk));
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString();
      if (!text) return resolveBody({});
      try { resolveBody(JSON.parse(text)); }
      catch { reject(new Error('Invalid request')); }
    });
    req.on('error', reject);
  });
}

export function devApi() {
  const handle = async (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    const handler = routes[path];
    if (!handler) return next();
    try {
      req.body = await readJson(req);
      await handler(req, adapt(res));
    } catch (error) {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify({ error: error.message || 'Request failed' }));
      }
    }
  };
  return {
    name: 'dev-api',
    configureServer(server) { server.middlewares.use(handle); }
  };
}
