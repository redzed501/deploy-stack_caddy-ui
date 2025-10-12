import dotenv from 'dotenv';
import bcrypt from 'bcrypt';
import { initDatabase, userStatements, db } from './database';

// Load environment variables
dotenv.config();

async function migrate() {
  try {
    console.log('Running database migration...');

    // Initialize schema
    initDatabase();

    // Check if default admin user exists
    const adminUsername = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
    const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'admin123';

    const existingAdmin = userStatements.findByUsername.get(adminUsername);

    if (!existingAdmin) {
      // Create default admin user
      const passwordHash = await bcrypt.hash(adminPassword, 10);
      userStatements.create.run(adminUsername, passwordHash);
      console.log(`Default admin user created: ${adminUsername}`);
      console.log(`Default password: ${adminPassword}`);
      console.log('IMPORTANT: Change the default password after first login!');
    } else {
      console.log('Admin user already exists');
    }

    console.log('Migration completed successfully');
    db.close();
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
}

migrate();
