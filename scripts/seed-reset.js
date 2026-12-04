import { resetStoreFiles } from '../server/store/store.js';

const store = await resetStoreFiles();
console.log(`Seed reset complete: ${store.startups.length} startups, ${store.challenges.length} challenges, ${store.pilots.length} pilots.`);
