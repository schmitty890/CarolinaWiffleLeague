import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { auth } from '../middleware/auth.js';

const router = express.Router();

/**
 * @swagger
 * components:
 *   schemas:
 *     User:
 *       type: object
 *       required:
 *         - email
 *         - password
 *       properties:
 *         email:
 *           type: string
 *           format: email
 *           description: User's email address
 *         password:
 *           type: string
 *           format: password
 *           minLength: 6
 *           description: User's password (min 6 characters)
 *       example:
 *         email: user@example.com
 *         password: password123
 *     AuthResponse:
 *       type: object
 *       properties:
 *         token:
 *           type: string
 *           description: JWT authentication token
 *         user:
 *           type: object
 *           properties:
 *             id:
 *               type: string
 *             email:
 *               type: string
 *   securitySchemes:
 *     bearerAuth:
 *       type: http
 *       scheme: bearer
 *       bearerFormat: JWT
 */

/**
 * @swagger
 * /api/auth/register:
 *   post:
 *     summary: Register a new user
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/User'
 *     responses:
 *       201:
 *         description: User successfully registered
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Invalid input or user already exists
 *       500:
 *         description: Server error
 */
const THROWS = ['R', 'L'];
const BATS = ['R', 'L', 'S'];
const POSITIONS = ['P', 'IF', 'OF'];
const SHIRT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];

router.post('/register', async (req, res) => {
  try {
    const {
      email, password,
      firstName, lastName, phone,
      throws: throwsHand, bats, positions,
      displayName, jerseyNumber, shirtSize, dob,
      emergencyContactName, emergencyContactPhone,
      lookingForTeam,
      acceptedTerms,
    } = req.body;

    // Required fields — kept intentionally minimal so signup is low-friction.
    // Everything else (phone, handedness, positions, etc.) is added later on the profile page.
    const missing = [];
    if (!email || !email.trim()) missing.push('Email');
    if (!password) missing.push('Password');
    if (!firstName || !firstName.trim()) missing.push('First name');
    if (!lastName || !lastName.trim()) missing.push('Last name');

    if (missing.length > 0) {
      return res.status(400).json({ error: `Missing or invalid: ${missing.join(', ')}` });
    }

    if (acceptedTerms !== true) {
      return res.status(400).json({ error: 'You must agree to the terms to sign up' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: 'User already exists with this email' });
    }

    // Build the user, only including optional fields that were actually provided
    const userData = {
      email,
      password,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      acceptedTermsAt: new Date(),
    };

    if (phone && phone.trim()) userData.phone = phone.trim();
    if (THROWS.includes(throwsHand)) userData.throws = throwsHand;
    if (BATS.includes(bats)) userData.bats = bats;
    if (Array.isArray(positions) && positions.length > 0
        && positions.every((p) => POSITIONS.includes(p))) {
      userData.positions = positions;
    }

    if (displayName && displayName.trim()) {
      userData.displayName = displayName.trim();
    }
    if (jerseyNumber !== undefined && jerseyNumber !== null && jerseyNumber !== '') {
      const n = Number(jerseyNumber);
      if (!Number.isNaN(n)) userData.jerseyNumber = n;
    }
    if (shirtSize && SHIRT_SIZES.includes(shirtSize)) {
      userData.shirtSize = shirtSize;
    }
    if (dob) {
      userData.dob = dob;
    }
    if (emergencyContactName && emergencyContactName.trim()) {
      userData.emergencyContactName = emergencyContactName.trim();
    }
    if (emergencyContactPhone && emergencyContactPhone.trim()) {
      userData.emergencyContactPhone = emergencyContactPhone.trim();
    }
    if (lookingForTeam === true || lookingForTeam === 'true') {
      userData.lookingForTeam = true;
    }

    const user = new User(userData);
    await user.save();

    // Generate JWT token (no expiration)
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);

    return res.status(201).json({
      token,
      user: user.toPublicJSON(),
    });
  } catch (error) {
    console.error('Registration error:', error);
    if (error.name === 'ValidationError') {
      return res.status(400).json({ error: error.message });
    }
    return res.status(500).json({
      error: 'Server error during registration',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

/**
 * @swagger
 * /api/auth/login:
 *   post:
 *     summary: Login with existing credentials
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/User'
 *     responses:
 *       200:
 *         description: Successfully logged in
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/AuthResponse'
 *       400:
 *         description: Invalid credentials
 *       500:
 *         description: Server error
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user || !user.isActive) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({ error: 'Invalid email or password' });
    }

    // Generate JWT token (no expiration)
    const token = jwt.sign({ userId: user.id }, process.env.JWT_SECRET);

    return res.json({
      token,
      user: user.toPublicJSON(),
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      error: 'Server error during login',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined,
    });
  }
});

/**
 * @swagger
 * /api/auth/me:
 *   get:
 *     summary: Get the currently authenticated user
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: Current user info
 *       401:
 *         description: Not authenticated
 */
router.get('/me', auth, (req, res) => {
  res.json({ user: req.user.toPublicJSON() });
});

export default router;
