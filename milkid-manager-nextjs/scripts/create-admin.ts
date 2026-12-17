import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import readline from 'node:readline';
import { getEnv } from '../src/lib/env';
import { User } from '../src/models/User';
import { strongPasswordSchema } from '../src/validators/auth.validator';
import { promptForHiddenInput } from './secure-prompt';

function ask(rl: readline.Interface, question: string): Promise<string> {
  return new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
}

async function main() {
  const { MONGODB_URI } = getEnv();
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });

  try {
    const name = await ask(rl, 'Administrator Name: ');
    const email = (await ask(rl, 'Administrator Email: ')).toLowerCase();
    rl.close();
    const password = await promptForHiddenInput('Initial password (input hidden): ');

    if (!name || !email) {
      console.error('Name and email are required.');
      process.exitCode = 1;
      return;
    }

    const passwordValidation = strongPasswordSchema.safeParse(password);
    if (!passwordValidation.success) {
      console.error(passwordValidation.error.issues.map(issue => issue.message).join(' '));
      process.exitCode = 1;
      return;
    }

    await mongoose.connect(MONGODB_URI, { dbName: 'milkid_db' });
    const existingAdmin = await User.exists({ role: 'admin' });
    if (existingAdmin) {
      console.error('An administrator already exists. Use the credential update procedure instead.');
      process.exitCode = 1;
      return;
    }
    const existing = await User.exists({ email });
    if (existing) {
      console.error('An account with that email already exists.');
      process.exitCode = 1;
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await User.create({
      name,
      email,
      passwordHash,
      role: 'admin',
      isActive: true,
    });

    console.log('Administrator created successfully.');
  } finally {
    rl.close();
    await mongoose.disconnect();
  }
}

main().catch(err => {
  console.error('Failed to create administrator:', err instanceof Error ? err.message : err);
  process.exit(1);
});
