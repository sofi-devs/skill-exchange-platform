const jwt = require('jsonwebtoken');
const logger = require('../utils/logger');

/**
 * authenticate — verifies the JWT access token sent in the
 * Authorization: Bearer <token> header. Populates req.user.
 */
function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.split(' ')[1] : null;

  if (!token) {
    return res.status(401).json({ message: 'Authentication required. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // { id, role, email }
    next();
  } catch (err) {
    logger.warn(`Auth failed: ${err.message}`);
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

/**
 * authorize — restricts a route to one or more roles.
 * Example: authorize('admin')
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to perform this action.' });
    }
    next();
  };
}

/**
 * ownerOrAdmin — allows the resource owner or an admin to proceed.
 * `getOwnerId` extracts the owning user id from req (params/body/etc).
 */
function ownerOrAdmin(getOwnerId) {
  return (req, res, next) => {
    const ownerId = getOwnerId(req);
    if (req.user.role === 'admin' || String(req.user.id) === String(ownerId)) {
      return next();
    }
    return res.status(403).json({ message: 'You can only manage your own resources.' });
  };
}

module.exports = { authenticate, authorize, ownerOrAdmin };
