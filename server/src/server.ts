// Syntaxe Node.js + Express + MySQL entrypoint (Hostinger & local ready).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CurriculumCatalog } from './curriculum.js';
import { createApp } from './router.js';
import { SyntaxeStore } from './store.js';
import { VocabCatalog } from './vocab.js';

// Load local .env if present (Node.js 22 native support)
const envPath = path.resolve(process.cwd(), '.env');
if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(envPath);
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicDir = path.resolve(__dirname, 'public');

const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || '0.0.0.0';

async function main() {
  const catalog = new CurriculumCatalog();
  const vocabCat = new VocabCatalog();

  const dbHost = process.env.DB_HOST?.trim();
  const dbUser = process.env.DB_USER?.trim();
  const dbName = process.env.DB_NAME?.trim();
  const dbPort = Number(process.env.DB_PORT || 3306);
  const dbPassword = process.env.DB_PASSWORD ?? '';
  const jsonFallbackPath = path.resolve(process.cwd(), 'data', 'syntaxe_state.json');

  let store: SyntaxeStore;
  if (dbHost && dbUser && dbName) {
    try {
      store = await SyntaxeStore.create(catalog, vocabCat, {
        dbHost,
        dbPort,
        dbUser,
        dbPassword,
        dbName,
      });
    } catch (err) {
      console.error('[Syntaxe] Error conectando a MySQL, pasando a respaldo JSON local:', err);
      store = await SyntaxeStore.create(catalog, vocabCat, { jsonFallbackPath });
    }
  } else {
    store = await SyntaxeStore.create(catalog, vocabCat, { jsonFallbackPath });
  }

  const app = createApp(catalog, store, publicDir);
  const server = app.listen(port, host, () => {
    const storage = store.storageInfo();
    console.log('=========================================================');
    console.log(`  Syntaxe  |  Node.js ${process.version}  |  ${storage.engine}`);
    console.log('=========================================================');
    console.log(`  Web local:          http://localhost:${port}`);
    const lan = detectLanIP();
    if (lan) {
      console.log(`  Móvil (misma WiFi): http://${lan}:${port}`);
    }
    console.log(`  Almacenamiento:     ${storage.path}`);
    console.log('=========================================================');
  });

  const shutdown = async () => {
    console.log('Apagando Syntaxe de forma limpia...');
    server.close();
    await store.close();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

function detectLanIP(): string {
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const entry of entries) {
      if (entry.family === 'IPv4' && !entry.internal) {
        return entry.address;
      }
    }
  }
  return '';
}

main().catch((err) => {
  console.error('[Syntaxe] Error fatal al iniciar:', err);
  process.exit(1);
});
