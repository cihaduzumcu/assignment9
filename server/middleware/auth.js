import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';

function sendUnauthorized(res) {
  res.set('WWW-Authenticate', 'Bearer');
  res.status(401).json({ error: 'Authentication required' });
}

function readToken(req) {
  const match = /^Bearer (\S+)$/i.exec(req.get('Authorization') ?? '');
  if (!match) return null;

  try {
    return jwt.verify(match[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    return null;
  }
}

export async function requireAuth(req, res, next) {
  const payload = readToken(req);
  if (!payload) return sendUnauthorized(res);

  try {
    const user = await User.findById(payload.sub);
    if (!user) return sendUnauthorized(res);

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}


export function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
}