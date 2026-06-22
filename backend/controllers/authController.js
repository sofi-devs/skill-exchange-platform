const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const UserModel = require('../models/userModel');
const TokenModel = require('../models/tokenModel');
const { generateAccessToken, generateRefreshToken } = require('../utils/generateToken');
const logger = require('../utils/logger');

const SALT_ROUNDS = 10;

async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;

    const existing = await UserModel.findByEmail(email.toLowerCase());
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    const signupBonus = Number(process.env.SIGNUP_BONUS_CREDITS || 10);

    const user = await UserModel.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      signupBonus,
    });

    logger.info(`New user registered: ${user.email} (id=${user.id})`);

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    await TokenModel.store(user.id, refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

    res.status(201).json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await UserModel.findByEmail(email.toLowerCase());

    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const match = await bcrypt.compare(password, user.password_hash);
    if (!match) {
      logger.warn(`Failed login attempt for ${email}`);
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    await TokenModel.store(user.id, refreshToken, new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));

    delete user.password_hash;
    logger.info(`User logged in: ${user.email} (id=${user.id})`);

    res.json({ user, accessToken, refreshToken });
  } catch (err) {
    next(err);
  }
}

async function refresh(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) return res.status(400).json({ message: 'Refresh token is required.' });

    const stored = await TokenModel.find(refreshToken);
    if (!stored) return res.status(401).json({ message: 'Refresh token is invalid or has been revoked.' });

    jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET, async (err, decoded) => {
      if (err) return res.status(401).json({ message: 'Refresh token expired. Please log in again.' });

      const user = await UserModel.findById(decoded.id);
      if (!user) return res.status(401).json({ message: 'User no longer exists.' });

      const accessToken = generateAccessToken(user);
      res.json({ accessToken });
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const { refreshToken } = req.body;
    if (refreshToken) await TokenModel.revoke(refreshToken);
    res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

async function me(req, res, next) {
  try {
    const user = await UserModel.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, me };
