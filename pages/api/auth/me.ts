import { NextApiRequest, NextApiResponse } from 'next';
import jwt from 'jsonwebtoken';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  const { auth_token } = req.cookies;

  if (!auth_token) {
    return res.status(401).json({ error: 'Not authenticated' });
  }

  try {
    const user = jwt.verify(auth_token, process.env.JWT_SECRET || 'fallback-secret-change-me');
    return res.status(200).json({ user });
  } catch (error) {
    return res.status(401).json({ error: 'Invalid token' });
  }
}