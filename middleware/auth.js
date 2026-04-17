exports.isLoggedIn = (req, res, next) => {
  if (req.session.user) return next();
  res.status(401).json({ error: 'Not authenticated' });
};
exports.isAdmin = (req, res, next) => {
  if (req.session.user?.role === 'admin') return next();
  res.status(403).json({ error: 'Admin access required' });
};
exports.isHOD = (req, res, next) => {
  if (req.session.user?.role === 'hod' && req.session.user?.hod_approved == 1) return next();
  if (req.session.user?.role === 'hod') return res.status(403).json({ error: 'HOD account pending approval' });
  res.status(403).json({ error: 'HOD access required' });
};
exports.isUser = (req, res, next) => {
  if (req.session.user?.role === 'user') return next();
  res.status(403).json({ error: 'User access required' });
};