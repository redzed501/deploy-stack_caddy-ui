import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { userStatements } from '../config/database';
import { User, UserWithoutPassword, JWTPayload } from '../types';

const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

export class AuthService {
  static async login(username: string, password: string): Promise<{ token: string; user: UserWithoutPassword } | null> {
    // Find user by username
    const user = userStatements.findByUsername.get(username) as User | undefined;

    if (!user) {
      return null;
    }

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);

    if (!isPasswordValid) {
      return null;
    }

    // Generate JWT token
    const payload: JWTPayload = {
      userId: user.id,
      username: user.username,
    };

    const signOptions: jwt.SignOptions = {
      expiresIn: JWT_EXPIRES_IN,
    };

    const token = jwt.sign(payload, JWT_SECRET, signOptions);

    // Return token and user (without password)
    const userWithoutPassword: UserWithoutPassword = {
      id: user.id,
      username: user.username,
      created_at: user.created_at,
    };

    return { token, user: userWithoutPassword };
  }

  static async createUser(username: string, password: string): Promise<UserWithoutPassword> {
    const passwordHash = await bcrypt.hash(password, 10);
    const result = userStatements.create.run(username, passwordHash);

    const user = userStatements.findById.get(result.lastInsertRowid) as User;

    return {
      id: user.id,
      username: user.username,
      created_at: user.created_at,
    };
  }
}
