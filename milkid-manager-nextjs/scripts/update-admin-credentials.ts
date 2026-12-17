import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import readline from 'node:readline';
import { connectToDatabase } from '../src/lib/db';
import { User } from '../src/models/User';
import { loginSchema, strongPasswordSchema } from '../src/validators/auth.validator';

class SafeScriptError extends Error {}

function ask(rl: readline.Interface, question: string): Promise<string> {
  return new Promise(resolve => rl.question(question, answer => resolve(answer.trim())));
}

function promptForEmails(): Promise<{ currentEmail: string; newEmail: string }> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return (async () => {
    try {
      const currentEmailInput = await ask(rl, 'Current administrator email: ');
      const newEmailInput = await ask(rl, 'New administrator email: ');
      const currentEmail = loginSchema.shape.email.safeParse(currentEmailInput);
      const newEmail = loginSchema.shape.email.safeParse(newEmailInput);
      if (!currentEmail.success || !newEmail.success) {
        throw new SafeScriptError('Enter valid email addresses.');
      }
      return { currentEmail: currentEmail.data, newEmail: newEmail.data };
    } finally {
      rl.close();
    }
  })();
}

function promptForPassword(): Promise<string> {
  const input = process.stdin;
  if (!input.isTTY || typeof input.setRawMode !== 'function') {
    throw new SafeScriptError('Run this command in an interactive terminal to enter the password securely.');
  }

  return new Promise((resolve, reject) => {
    let password = '';
    let finished = false;
    const wasRaw = input.isRaw;

    const finish = (error?: Error) => {
      if (finished) return;
      finished = true;
      input.removeListener('data', onData);
      input.setRawMode(wasRaw);
      input.pause();
      process.stdout.write('\n');
      if (error) reject(error);
      else resolve(password);
    };

    const onData = (chunk: Buffer | string) => {
      for (const character of chunk.toString()) {
        if (character === '\r' || character === '\n') {
          finish();
          return;
        }
        if (character === '\u0003' || character === '\u0004') {
          finish(new SafeScriptError('Credential update cancelled.'));
          return;
        }
        if (character === '\u007f' || character === '\b') {
          password = Array.from(password).slice(0, -1).join('');
        } else if (character >= ' ') {
          password += character;
        }
      }
    };

    process.stdout.write('New password (input hidden): ');
    input.setEncoding('utf8');
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

function promptForConfirmation(accountId: string): Promise<boolean> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return (async () => {
    try {
      const confirmation = await ask(
        rl,
        `Target administrator ID ${accountId}. Type UPDATE ADMIN CREDENTIALS to continue: `,
      );
      return confirmation === 'UPDATE ADMIN CREDENTIALS';
    } finally {
      rl.close();
    }
  })();
}

function isDuplicateKeyError(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 11000;
}

async function main() {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new SafeScriptError('Run this command in an interactive terminal.');
  }

  let connected = false;
  try {
    const { currentEmail, newEmail } = await promptForEmails();
    await connectToDatabase();
    connected = true;

    const target = await User.findOne({
      email: currentEmail,
      role: 'admin',
      isActive: true,
    }).select('+passwordHash');
    if (!target) {
      throw new SafeScriptError('No active administrator matches the current email.');
    }

    if (await User.exists({ email: newEmail, _id: { $ne: target._id } })) {
      throw new SafeScriptError('The new email is already assigned to another account.');
    }

    const newPassword = await promptForPassword();
    const passwordValidation = strongPasswordSchema.safeParse(newPassword);
    if (!passwordValidation.success) {
      throw new SafeScriptError(passwordValidation.error.issues.map(issue => issue.message).join(' '));
    }
    if (await bcrypt.compare(newPassword, target.passwordHash)) {
      throw new SafeScriptError('Choose a password different from the current password.');
    }

    if (!(await promptForConfirmation(String(target._id)))) {
      throw new SafeScriptError('Credential update cancelled; no changes were made.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 12);
    let result;
    try {
      result = await User.updateOne(
        {
          _id: target._id,
          email: currentEmail,
          passwordHash: target.passwordHash,
          role: 'admin',
          isActive: true,
        },
        {
          $set: { email: newEmail, passwordHash },
          $inc: { sessionVersion: 1 },
          $unset: {
            pendingEmail: 1,
            emailVerificationTokenHash: 1,
            emailVerificationExpiresAt: 1,
            passwordResetTokenHash: 1,
            passwordResetExpiresAt: 1,
          },
        },
        { runValidators: true },
      );
    } catch (error) {
      if (isDuplicateKeyError(error)) {
        throw new SafeScriptError('The new email is already assigned to another account.');
      }
      throw error;
    }

    if (result.matchedCount !== 1) {
      throw new SafeScriptError('The administrator record changed during this update; no credentials were changed.');
    }

    console.info('Administrator credentials updated. Existing sessions are invalidated.');
  } finally {
    if (connected && mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  }
}

main().catch(error => {
  if (error instanceof SafeScriptError) {
    console.error(error.message);
  } else {
    console.error(
      'Credential update failed due to an unexpected database or runtime error. No credential values were logged.',
    );
  }
  process.exitCode = 1;
});
