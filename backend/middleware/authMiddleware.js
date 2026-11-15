import jwt from 'jsonwebtoken';
import { ADMIN_CONFIG } from '../config/adminConfig.js';
import { Storage } from '../services/storage.js';

export function verifyToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authorization token required. Please sign in.' });
  }

  const token = authHeader.split(' ')[1];
  if (!token || token === 'null' || token === 'undefined' || token.trim() === '') {
    return res.status(401).json({ error: 'Authorization token required. Please sign in.' });
  }

  // Support active secret and fallback secrets for seamless session persistence across server restarts
  const candidateSecrets = [
    ADMIN_CONFIG.jwtSecret,
    process.env.JWT_SECRET,
    'robogenesis_ultra_secure_jwt_secret_token_2026_xyz!#',
  ].filter(Boolean);

  const secrets = [...new Set(candidateSecrets)];

  let decoded = null;
  for (const secret of secrets) {
    try {
      decoded = jwt.verify(token, secret);
      if (decoded) break;
    } catch {
      // try next secret
    }
  }

  if (!decoded) {
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }

  req.user = decoded;
  next();
}

export function verifyAdmin(req, res, next) {
  verifyToken(req, res, () => {
    if (req.user && req.user.role === 'admin') {
      return next();
    }
    return res.status(403).json({ error: 'Access denied. Administrative privileges required.' });
  });
}
