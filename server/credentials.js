import bcrypt from 'bcrypt';

const BCRYPT_COST = 12;
const MIN_PASSWORD_CHARS = 8;
const MAX_PASSWORD_BYTES = 72;

export function checkNewCredentials({ email, password }) {
  if (typeof email !== 'string' || typeof password !== 'string') {
    return 'email and password are required and must be text';
  }
  if (password.length < MIN_PASSWORD_CHARS) {
    return `password must be at least ${MIN_PASSWORD_CHARS} characters`;
  }
  if (Buffer.byteLength(password) > MAX_PASSWORD_BYTES) {
    return `password must be at most ${MAX_PASSWORD_BYTES} bytes`;
  }
  return null;
}

export function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_COST);
}