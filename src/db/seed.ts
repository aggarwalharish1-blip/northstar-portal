import "dotenv/config";
import { ensureDemoUser } from "../lib/seed-user";
import { pool } from "./index";

async function main() {
  const demo = await ensureDemoUser();
  console.log(`Seed complete. Demo user ready: ${demo.email} (${demo.id})`);
  await pool.end();
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
