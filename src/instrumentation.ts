// Open the database (and run migrations) on server start instead of on first request.
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { getDb } = await import("./db");
    getDb();
  }
}
