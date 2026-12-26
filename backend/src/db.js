import pg from "pg";
const { Pool } = pg;
export const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: process.env.NODE_ENV === "production" ? { rejectUnauthorized: true } : undefined, max: 10, idleTimeoutMillis: 30000 });
pool.on("error", (err) => console.error("Unexpected PostgreSQL pool error", err));
