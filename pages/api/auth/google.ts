import { NextApiRequest, NextApiResponse } from 'next';
import { OAuth2Client } from 'google-auth-library';
import jwt from 'jsonwebtoken';
import { serialize } from 'cookie';
import { generateWelcomeMessage } from '../../../lib/genai-onboarding';

const client = new OAuth2Client(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).end();

  const { id_token } = req.body;

  if (!id_token) {
    return res.status(400).json({ error: 'Missing ID token' });
  }

  try {
    // 1. Verify Token with Google (Server-Side)
    const ticket = await client.verifyIdToken({
      idToken: id_token,
      audience: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
    });
    
    const payload = ticket.getPayload();
    if (!payload) throw new Error("Invalid token payload");

    // 2. Security Checks
    const { email, name, picture, sub: googleId, email_verified } = payload;

    if (!email_verified) {
      return res.status(403).json({ error: 'Google email is not verified. Please verify your email with Google first.' });
    }

    if (!email) {
        return res.status(400).json({ error: 'Email permission denied.' });
    }

    // 3. Database Sync (Mocked for this implementation, typically you'd allow Upsert here)
    // In a real app: const user = await db.user.upsert({ ... })
    const user = { 
        id: googleId, // using google sub as ID for mock
        email, 
        name: name || 'User', 
        picture, 
        role: 'user' 
    };

    // 4. Call Google Studio AI (Gemini) Server-Side
    // We do this here securely using server keys not exposed to client
    const welcomeMessage = await generateWelcomeMessage(user.name, user.email);

    // 5. Issue Secure Session (HttpOnly Cookie)
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name, picture: user.picture },
      process.env.JWT_SECRET || 'fallback-secret-change-me',
      { expiresIn: '7d' }
    );

    const serializedCookie = serialize('auth_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      path: '/',
    });

    res.setHeader('Set-Cookie', serializedCookie);

    // 6. Return non-sensitive profile data + AI content
    return res.status(200).json({
      success: true,
      user: {
        name: user.name,
        email: user.email,
        picture: user.picture
      },
      onboarding: {
        message: welcomeMessage
      }
    });

  } catch (error) {
    console.error('Auth Error:', error);
    return res.status(401).json({ error: 'Authentication failed' });
  }
}