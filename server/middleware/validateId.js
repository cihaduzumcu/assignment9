import mongoose from 'mongoose';

export function validateId(req, res, next) {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ error: `"${id}" is not a valid id` });
  }
  next();
}