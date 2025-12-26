#!/usr/bin/env node

import { MongoClient } from "mongodb";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";

// Load environment variables from .env file
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function loadEnv() {
  try {
    const envFile = readFileSync(join(__dirname, ".env"), "utf-8");
    const envVars = {};
    envFile.split("\n").forEach((line) => {
      const trimmed = line.trim();
      if (trimmed && !trimmed.startsWith("#")) {
        const [key, ...valueParts] = trimmed.split("=");
        if (key && valueParts.length > 0) {
          envVars[key.trim()] = valueParts.join("=").trim();
        }
      }
    });
    return envVars;
  } catch (error) {
    console.warn("⚠️  Could not read .env file, using defaults");
    return {};
  }
}

const env = loadEnv();
const MONGODB_URI = env.MONGODB_URI || process.env.MONGODB_URI || "mongodb://localhost:27017";
const DEFAULT_DATABASE = env.MONGODB_DATABASE || process.env.MONGODB_DATABASE || "test";

async function testConnection() {
  console.log("🔍 Testing MongoDB Connection...");
  console.log("📍 Connection URI:", MONGODB_URI.replace(/\/\/.*@/, "//***:***@"));
  console.log("📊 Default Database:", DEFAULT_DATABASE);
  console.log("");

  let client;
  try {
    // Connect to MongoDB
    console.log("⏳ Connecting to MongoDB...");
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    console.log("✅ Successfully connected to MongoDB!");
    console.log("");

    // Test database access
    const db = client.db(DEFAULT_DATABASE);
    console.log(`📂 Accessing database: ${DEFAULT_DATABASE}`);

    // List collections
    const collections = await db.listCollections().toArray();
    console.log(`✅ Found ${collections.length} collection(s):`);
    collections.forEach((col, index) => {
      console.log(`   ${index + 1}. ${col.name}`);
    });
    console.log("");

    // Get database stats
    const stats = await db.stats();
    console.log("📊 Database Statistics:");
    console.log(`   Collections: ${stats.collections}`);
    console.log(`   Documents: ${stats.objects}`);
    console.log(`   Data Size: ${(stats.dataSize / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Storage Size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`);
    console.log("");

    // Test a simple query on first collection (if exists)
    if (collections.length > 0) {
      const firstCollection = collections[0].name;
      const sampleCollection = db.collection(firstCollection);
      const count = await sampleCollection.countDocuments();
      console.log(`📄 Sample collection "${firstCollection}":`);
      console.log(`   Document count: ${count}`);
      
      if (count > 0) {
        const sample = await sampleCollection.findOne();
        console.log(`   Sample document keys: ${Object.keys(sample || {}).join(", ")}`);
      }
    }

    console.log("");
    console.log("🎉 Connection test successful! Your MongoDB MCP Server is ready to use.");

  } catch (error) {
    console.error("❌ Connection test failed!");
    console.error("Error:", error.message);
    
    if (error.message.includes("authentication")) {
      console.error("\n💡 Tip: Check your username and password in the connection string.");
    } else if (error.message.includes("ENOTFOUND") || error.message.includes("getaddrinfo")) {
      console.error("\n💡 Tip: Check your cluster hostname in the connection string.");
    } else if (error.message.includes("timeout")) {
      console.error("\n💡 Tip: Check your network connection and MongoDB Atlas IP whitelist.");
    }
    
    process.exit(1);
  } finally {
    if (client) {
      await client.close();
      console.log("\n🔌 Connection closed.");
    }
  }
}

testConnection();

