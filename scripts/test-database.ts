import "dotenv/config";
import mariadb from "mariadb";

async function main() {
  const pool = mariadb.createPool({
    host: process.env.DATABASE_HOST,
    port: Number(process.env.DATABASE_PORT ?? 3306),
    user: process.env.DATABASE_USER,
    password: process.env.DATABASE_PASSWORD,
    database: process.env.DATABASE_NAME,
    connectionLimit: 1,
    connectTimeout: 10_000,
  });

  let connection;

  try {
    connection = await pool.getConnection();

    const rows = await connection.query(
      "SELECT 1 AS connected, DATABASE() AS databaseName",
    );

    console.log("Database connected successfully:");
    console.log(rows);
  } catch (error) {
    console.error("Direct database connection failed:");
    console.error(error);
    process.exitCode = 1;
  } finally {
    connection?.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
