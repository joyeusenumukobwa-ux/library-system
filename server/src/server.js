import { app } from './app.js';
import { config } from './config.js';

if (config.jwtSecret.length < 32) {
  console.error('JWT_SECRET in server/.env must be at least 32 characters.');
  process.exit(1);
}
app.listen(config.port, (error) => {
  if (error) {
    console.error(`Could not start the server: ${error.message}`);
    process.exit(1);
  }
  console.log(`Library API running on http://localhost:${config.port}`);
});
