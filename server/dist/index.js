import { config } from './config.js';
import { getDb } from './db/database.js';
import { seedDatabase } from './db/seed.js';
import { createApp } from './app.js';
// Ensure DB schema exists and seed demo catalog if empty
getDb();
seedDatabase();
const app = createApp();
app.listen(config.port, () => {
    console.log(`SoleFlow API démarrée sur http://localhost:${config.port}/api/v1`);
});
//# sourceMappingURL=index.js.map