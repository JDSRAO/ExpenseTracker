import type { SQLiteDatabase } from "expo-sqlite";
import type { SqliteDatabase, SqliteRunResult, SqliteRow, SqliteValue } from "./types.js";

export class ExpoSqliteAdapter implements SqliteDatabase {
  public constructor(private readonly database: SQLiteDatabase) {}

  public execAsync(sql: string): Promise<void> {
    return this.database.execAsync(sql);
  }

  public async runAsync(sql: string, params: readonly SqliteValue[] = []): Promise<SqliteRunResult> {
    const result = await this.database.runAsync(sql, [...params]);
    return { changes: result.changes, lastInsertRowId: result.lastInsertRowId };
  }

  public getAllAsync<T extends SqliteRow = SqliteRow>(
    sql: string,
    params: readonly SqliteValue[] = [],
  ): Promise<readonly T[]> {
    return this.database.getAllAsync<T>(sql, [...params]);
  }

  public getFirstAsync<T extends SqliteRow = SqliteRow>(
    sql: string,
    params: readonly SqliteValue[] = [],
  ): Promise<T | null> {
    return this.database.getFirstAsync<T>(sql, [...params]);
  }

  public async withTransactionAsync<T>(task: () => Promise<T>): Promise<T> {
    let result: T | undefined;
    await this.database.withTransactionAsync(async () => {
      result = await task();
    });
    return result as T;
  }
}

export async function openExpoSqliteDatabase(name = "expense-tracker.sqlite"): Promise<ExpoSqliteAdapter> {
  const module = await import("expo-sqlite");
  return new ExpoSqliteAdapter(await module.openDatabaseAsync(name));
}
