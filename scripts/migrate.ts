#!/usr/bin/env tsx
//Migration runner for PostgreSQL schema

import { readFileSync } from "fs";
import pg from "pg";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function runMigration() {
  const client = new pg.Client({
    connectionString: process.env.DATABASE_URL,
  });

  try {
    await client.connect();
    console.log("✓ Connected to database");

    const sql = readFileSync(
      join(__dirname, "../migrations/001_init.sql"),
      "utf8"
    );

    await client.query(sql);
    console.log("✓ Migration 001_init.sql applied successfully");

    await client.end();
  } catch (error) {
    console.error("✗ Migration failed:", error);
    process.exit(1);
  }
}

runMigration();
