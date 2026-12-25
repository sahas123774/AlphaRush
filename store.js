import { existsSync } from "node:fs";
if (existsSync(".env")) process.loadEnvFile(".env");
export async function storage() {
  if (process.env.MONGO_URI) {
    const { MongoClient } = await import("mongodb");
    const client = await new MongoClient(process.env.MONGO_URI, {
      serverSelectionTimeoutMS: 8000,
    }).connect();
    const col = client
      .db(process.env.MONGO_DB || "alpharush")
      .collection("matches");
    await col.createIndex({ owner: 1, time: -1 });
    return {
      save: (rows) => col.insertMany(rows),
      history: (key) =>
        col
          .find({ owner: key }, { projection: { owner: 0, _id: 0 } })
          .sort({ time: -1 })
          .limit(10)
          .toArray(),
    };
  }
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(process.env.DB_PATH || "alpharush.sqlite");
  db.exec(
    "CREATE TABLE IF NOT EXISTS matches(owner TEXT, time INTEGER, result TEXT);CREATE INDEX IF NOT EXISTS recent ON matches(owner,time DESC)",
  );
  return {
    save(rows) {
      for (const { owner, time, ...row } of rows)
        db.prepare("INSERT INTO matches VALUES (?,?,?)").run(
          owner,
          time,
          JSON.stringify({ ...row, time }),
        );
    },
    history(key) {
      return db
        .prepare(
          "SELECT result FROM matches WHERE owner=? ORDER BY time DESC LIMIT 10",
        )
        .all(key)
        .map((x) => JSON.parse(x.result));
    },
  };
}
