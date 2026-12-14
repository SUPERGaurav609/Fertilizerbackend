import jwt from 'jsonwebtoken';
import User from '../models/User.js';

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized, no token' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) {
      return res.status(401).json({ message: 'Account not found or inactive' });
    }
    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Token invalid or expired' });
  }
};

export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied for role '${req.user.role}'. Required: ${roles.join(', ')}`,
      });
    }
    next();
  };
};

// Strictly restrict order editing rights to Regional Manager (rm) and AGM (agm) ONLY
export const authorizeOrderEditor = (req, res, next) => {
  if (!['rm', 'agm'].includes(req.user.role)) {
    return res.status(403).json({
      message: 'Editing rights are strictly restricted to Regional Manager (RM) and AGM only.',
    });
  }
  next();
};
