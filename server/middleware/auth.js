import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    // Populate currentTeam so `req.user.toPublicJSON()` serializes the team
    // as a full object (name, slug, abbreviation, ...) rather than a raw id.
    const user = await User.findById(decoded.userId).populate('currentTeam');

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    req.userId = user.id;
    req.user = user;
    return next();
  } catch (error) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
};

// Like `auth`, but doesn't 401 when no token is present. Use for routes that
// behave differently for signed-in vs anonymous viewers (e.g., showing
// per-user vote state on otherwise public lists).
export const optionalAuth = async (req, res, next) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return next();
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.userId).populate('currentTeam');
    if (user && user.isActive) {
      req.userId = user.id;
      req.user = user;
    }
  } catch (_err) {
    // Silently treat as anonymous on bad token.
  }
  return next();
};

export const requireAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required' });
  }
  return next();
};

export default auth;
