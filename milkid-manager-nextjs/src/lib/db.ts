import mongoose from 'mongoose';
import { getEnv } from './env';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

interface DnsAnswer {
  type: number;
  data: string;
}

declare global {
  var __milkidMongoose: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__milkidMongoose ?? {
  conn: null,
  promise: null,
};

if (!globalThis.__milkidMongoose) {
  globalThis.__milkidMongoose = cached;
}

function isDnsAnswer(value: unknown): value is DnsAnswer {
  return (
    typeof value === 'object' &&
    value !== null &&
    'type' in value &&
    typeof value.type === 'number' &&
    'data' in value &&
    typeof value.data === 'string'
  );
}

async function resolveDnsOverHttps(name: string, type: number): Promise<DnsAnswer[]> {
  const response = await fetch(
    `https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`,
    {
      headers: { accept: 'application/dns-json' },
      signal: AbortSignal.timeout(5000),
      cache: 'no-store',
    },
  );
  if (!response.ok) {
    throw new Error(`DNS HTTPS lookup failed with status ${response.status}`);
  }

  const result: unknown = await response.json();
  if (
    typeof result !== 'object' ||
    result === null ||
    !('Status' in result) ||
    result.Status !== 0 ||
    !('Answer' in result) ||
    !Array.isArray(result.Answer)
  ) {
    throw new Error(`DNS HTTPS lookup returned no records for ${name}`);
  }

  const answers = result.Answer.filter(
    (answer): answer is DnsAnswer => isDnsAnswer(answer) && answer.type === type,
  );
  if (!answers.length) {
    throw new Error(`DNS HTTPS lookup returned no records for ${name}`);
  }
  return answers;
}

async function createAtlasSeedUri(uri: string): Promise<string> {
  const source = new URL(uri);
  const srvRecords = await resolveDnsOverHttps(`_mongodb._tcp.${source.hostname}`, 33);
  const txtRecords = await resolveDnsOverHttps(source.hostname, 16);
  const seeds = srvRecords.map(({ data }) => {
    const [, , port, host] = data.split(' ');
    if (!port || !host || !/^\d+$/.test(port)) {
      throw new Error('DNS HTTPS lookup returned an invalid MongoDB SRV record');
    }
    return `${host.replace(/\.$/, '')}:${port}`;
  });
  const options = new URLSearchParams(source.searchParams);

  for (const { data } of txtRecords) {
    const txt = data.replace(/^"|"$/g, '');
    for (const [key, value] of new URLSearchParams(txt)) {
      if ((key === 'authSource' || key === 'replicaSet') && !options.has(key)) {
        options.set(key, value);
      }
    }
  }

  if (!options.has('tls')) options.set('tls', 'true');
  const credentials = source.username
    ? `${source.username}${source.password ? `:${source.password}` : ''}@`
    : '';
  return `mongodb://${credentials}${seeds.join(',')}${source.pathname}?${options.toString()}`;
}

async function connect(uri: string, options: mongoose.ConnectOptions): Promise<typeof mongoose> {
  try {
    return await mongoose.connect(uri, options);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!uri.startsWith('mongodb+srv://') || !/querySrv|queryTxt/.test(message)) {
      throw error;
    }

    const seedUri = await createAtlasSeedUri(uri);
    return mongoose.connect(seedUri, options);
  }
}

export async function connectToDatabase(): Promise<typeof mongoose> {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const { MONGODB_URI, NODE_ENV } = getEnv();
    const options = {
        dbName: 'milkid_db',
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 20000,
        maxPoolSize: 10,
      } satisfies mongoose.ConnectOptions;
    cached.promise = connect(MONGODB_URI, options)
      .then(m => {
        if (NODE_ENV === 'development') {
          console.info('[db] Connected to MongoDB Atlas (milkid_db)');
        }
        return m;
      })
      .catch(err => {
        cached.promise = null;
        const message = err instanceof Error ? err.message : 'Unknown database error';
        throw new Error(`Database connection failed: ${message.replace(/\/\/[^@]+@/, '//***@')}`);
      });
  }

  cached.conn = await cached.promise;
  return cached.conn;
}
