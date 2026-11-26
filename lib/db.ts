import mysql from "mysql2/promise";
import { getServerEnv } from "@/lib/env";

declare global {
  var __archeMysqlPool: mysql.Pool | undefined;
}

export function getPool(): mysql.Pool {
  if (!global.__archeMysqlPool) {
    const env = getServerEnv();
    global.__archeMysqlPool = mysql.createPool({
      host: env.dbHost,
      port: env.dbPort,
      database: env.dbName,
      user: env.dbUser,
      password: env.dbPassword,
      waitForConnections: true,
      connectionLimit: 5,
      maxIdle: 3,
      idleTimeout: 60000,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 10000,
      timezone: "Z",
      charset: "utf8mb4",
    });
  }
  return global.__archeMysqlPool;
}

export async function query<T = mysql.RowDataPacket[]>(
  sql: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params: any[] = []
): Promise<T> {
  const pool = getPool();
  const [rows] = await pool.query(sql, params);
  return rows as T;
}

export async function execute(
  sql: string,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  params: any[] = []
): Promise<mysql.ResultSetHeader> {
  const pool = getPool();
  const [result] = await pool.execute<mysql.ResultSetHeader>(sql, params);
  return result;
}
