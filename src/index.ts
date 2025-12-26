#!/usr/bin/env node

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
  Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { MongoClient, Db, ObjectId } from "mongodb";

// Environment variable for MongoDB connection
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://localhost:27017";
const DEFAULT_DATABASE = process.env.MONGODB_DATABASE || "test";

// MongoDB client and database instances
let client: MongoClient;
let db: Db;

// Helper function to connect to MongoDB
async function connectToMongoDB(): Promise<void> {
  if (!client) {
    client = new MongoClient(MONGODB_URI);
    await client.connect();
    db = client.db(DEFAULT_DATABASE);
    console.error(`Connected to MongoDB (READ-ONLY) at ${MONGODB_URI}, database: ${DEFAULT_DATABASE}`);
  }
}

// Helper function to format MongoDB results
function formatMongoResult(data: any): string {
  return JSON.stringify(data, null, 2);
}

// Relationship metadata map: Maps target collection to sources that reference it
// Structure: {targetCollection: [{sourceCollection, fieldPaths[], relationshipTypes[]}]}
const RELATIONSHIP_MAP: Record<string, Array<{
  sourceCollection: string;
  fieldPaths: string[];
  relationshipTypes: string[];
}>> = {
  "entities": [
    { sourceCollection: "events", fieldPaths: ["entities", "metadata.entitiesParticipating", "metadata.entityOrganizer", "metadata.entitiesAffected", "metadata.entitiesPartnering", "metadata.entityAnnouncing", "metadata.entityAcquiring", "metadata.entityPlaintiff", "metadata.entityDefendant", "metadata.entityAcquired", "metadata.entityUndergoingChange", "metadata.entityAwarded", "metadata.entityIssuing", "metadata.entityLayingOff", "metadata.entityFundraising", "metadata.entityPublishing"], relationshipTypes: ["one-to-many", "one-to-one"] },
    { sourceCollection: "market_segments", fieldPaths: ["entities"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "product_use_cases", fieldPaths: ["entities"], relationshipTypes: ["one-to-many"] },
  ],
  "products": [
    { sourceCollection: "entities", fieldPaths: ["products"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "events", fieldPaths: ["metadata.productUseCases", "metadata.product"], relationshipTypes: ["one-to-many", "one-to-one"] },
    { sourceCollection: "product_requirements", fieldPaths: ["product_capabilities"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "product_use_cases", fieldPaths: ["product_requirements"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "products", fieldPaths: ["product_use_cases"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "technical_similar_products", fieldPaths: ["similarProducts"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "technical_similar_products_V2", fieldPaths: ["similarProducts"], relationshipTypes: ["one-to-many"] },
  ],
  "market_segments": [
    { sourceCollection: "entities", fieldPaths: ["marketSegments", "dominantSegment", "primarySolutionSegments", "secondarySolutionSegments"], relationshipTypes: ["one-to-many", "one-to-one"] },
    { sourceCollection: "events", fieldPaths: ["metadata.marketSegments"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "investors", fieldPaths: ["solutionSegments", "marketSegments"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "personas", fieldPaths: ["industry.vertical.segments"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "product_capabilities", fieldPaths: ["solutionSegments"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "product_features", fieldPaths: ["solutionSegments"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "products", fieldPaths: ["primarySolutionSegment", "secondarySolutionSegments", "marketSegments"], relationshipTypes: ["one-to-one", "one-to-many"] },
    { sourceCollection: "reports", fieldPaths: ["solutionSegments"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "verticals", fieldPaths: ["segments"], relationshipTypes: ["one-to-many"] },
  ],
  "domains": [
    { sourceCollection: "personas", fieldPaths: ["universe.domains"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "product_use_cases", fieldPaths: ["domain", "domains"], relationshipTypes: ["one-to-one", "one-to-many"] },
  ],
  "industries": [
    { sourceCollection: "entities", fieldPaths: ["industries"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "personas", fieldPaths: ["industry"], relationshipTypes: ["one-to-one"] },
    { sourceCollection: "product_use_cases", fieldPaths: ["industries"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "products", fieldPaths: ["industries"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "reports", fieldPaths: ["industries"], relationshipTypes: ["one-to-many"] },
  ],
  "investors": [
    { sourceCollection: "events", fieldPaths: ["metadata.investors"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "investments", fieldPaths: ["investor"], relationshipTypes: ["one-to-one"] },
    { sourceCollection: "market_segments", fieldPaths: ["investors"], relationshipTypes: ["one-to-many"] },
  ],
  "product_features": [
    { sourceCollection: "market_segments", fieldPaths: ["features"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "product_capabilities", fieldPaths: ["technical_features"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "products", fieldPaths: ["segmentSpecificFeatures", "generalFeatures", "technical_features"], relationshipTypes: ["one-to-many"] },
  ],
  "people": [
    { sourceCollection: "entities", fieldPaths: ["notablePeople"], relationshipTypes: ["one-to-many"] },
  ],
  "goals": [
    { sourceCollection: "personas", fieldPaths: ["goals"], relationshipTypes: ["one-to-many"] },
  ],
  "needs": [
    { sourceCollection: "personas", fieldPaths: ["needs"], relationshipTypes: ["one-to-many"] },
  ],
  "roles": [
    { sourceCollection: "personas", fieldPaths: ["role"], relationshipTypes: ["one-to-one"] },
  ],
  "universes": [
    { sourceCollection: "domains", fieldPaths: ["universe"], relationshipTypes: ["one-to-one"] },
    { sourceCollection: "personas", fieldPaths: ["universe"], relationshipTypes: ["one-to-one"] },
    { sourceCollection: "product_use_cases", fieldPaths: ["universe"], relationshipTypes: ["one-to-one"] },
  ],
  "verticals": [
    { sourceCollection: "industries", fieldPaths: ["verticals"], relationshipTypes: ["one-to-many"] },
    { sourceCollection: "personas", fieldPaths: ["industry.vertical"], relationshipTypes: ["one-to-one"] },
    { sourceCollection: "products", fieldPaths: ["verticals"], relationshipTypes: ["one-to-many"] },
  ],
  "reports": [
    { sourceCollection: "product_use_cases", fieldPaths: ["reports"], relationshipTypes: ["one-to-many"] },
  ],
};

// Helper function to build MongoDB query for a field path that references an ID
function buildRelationshipQuery(fieldPath: string, targetId: any, isArray: boolean): any {
  // Handle nested paths and array fields
  if (isArray) {
    // For array fields, use $elemMatch
    return { [fieldPath]: { $elemMatch: { _id: targetId } } };
  } else if (fieldPath.includes('.')) {
    // For nested paths, check both direct _id and nested _id
    const parts = fieldPath.split('.');
    const lastPart = parts[parts.length - 1];
    if (lastPart === '_id') {
      // Direct nested _id reference
      return { [fieldPath]: targetId };
    } else {
      // Embedded object with _id field
      return { [`${fieldPath}._id`]: targetId };
    }
  } else {
    // Simple field path
    return { [`${fieldPath}._id`]: targetId };
  }
}

// Helper function to get nested value from object using dot notation path
function getNestedValue(obj: any, path: string): any {
  const parts = path.split('.');
  let current = obj;
  
  for (const part of parts) {
    if (current === null || current === undefined) {
      return undefined;
    }
    current = current[part];
  }
  
  return current;
}

// Helper function to parse JSON query strings
function parseJsonQuery(queryString: string): any {
  try {
    // Handle ObjectId references
    const processedQuery = queryString.replace(
      /ObjectId\(['"]([^'"]+)['"]\)/g,
      (_match, id) => `{"$oid":"${id}"}`
    );
    
    const parsed = JSON.parse(processedQuery, (_key, value) => {
      if (value && typeof value === 'object' && value.$oid) {
        return new ObjectId(value.$oid);
      }
      return value;
    });
    
    return parsed;
  } catch (error) {
    throw new Error(`Invalid JSON query: ${error instanceof Error ? error.message : String(error)}`);
  }
}

// Helper function to normalize ID for comparison (handles ObjectId and string)
function normalizeId(id: any): string {
  if (id instanceof ObjectId) {
    return id.toString();
  }
  if (typeof id === 'string') {
    return id;
  }
  return String(id);
}

// Helper function to recursively find references to a target ID in a value
function findReferencesRecursive(
  value: any,
  targetId: string,
  path: string = '',
  maxDepth: number = 10,
  currentDepth: number = 0
): string[] {
  const matches: string[] = [];
  
  // Prevent infinite recursion
  if (currentDepth >= maxDepth) {
    return matches;
  }
  
  // Normalize the current value for comparison
  const normalizedValue = normalizeId(value);
  const normalizedTarget = normalizeId(targetId);
  
  // Check if current value matches target ID
  if (normalizedValue === normalizedTarget) {
    matches.push(path || 'root');
  }
  
  // Handle arrays
  if (Array.isArray(value)) {
    value.forEach((item, index) => {
      const arrayPath = path ? `${path}[${index}]` : `[${index}]`;
      matches.push(...findReferencesRecursive(item, targetId, arrayPath, maxDepth, currentDepth + 1));
    });
  }
  // Handle objects (but not ObjectId, Date, or null)
  else if (value !== null && typeof value === 'object' && !(value instanceof ObjectId) && !(value instanceof Date)) {
    for (const [key, val] of Object.entries(value)) {
      const objectPath = path ? `${path}.${key}` : key;
      matches.push(...findReferencesRecursive(val, targetId, objectPath, maxDepth, currentDepth + 1));
    }
  }
  
  return matches;
}

// Create the MCP server
const server = new Server(
  {
    name: "mongodb-mcp-server-readonly",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Tool definitions - READ-ONLY operations for data exploration and analysis
const tools: Tool[] = [
  {
    name: "mongodb_list_databases",
    description: "List all databases in the MongoDB instance with their sizes and collection counts",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "mongodb_list_collections",
    description: "List all collections in a database with their document counts and sizes",
    inputSchema: {
      type: "object",
      properties: {
        includeStats: {
          type: "boolean",
          description: "Include collection statistics (document count, size)",
          default: false,
        },
      },
    },
  },
  {
    name: "mongodb_find",
    description: "Query and retrieve documents from a MongoDB collection using find(). Supports complex queries, projections, sorting, and pagination. Use mongodb_get_relationships to discover related collections and field paths.",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        query: {
          type: "string",
          description: "MongoDB query filter as JSON string (e.g., '{\"age\": {\"$gte\": 18}}' or '{\"_id\": ObjectId(\"...\")}')",
          default: "{}",
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string (e.g., '{\"name\": 1, \"_id\": 0}')",
        },
        sort: {
          type: "string",
          description: "Sort order as JSON string (e.g., '{\"age\": -1}')",
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        skip: {
          type: "number",
          description: "Number of documents to skip for pagination",
          default: 0,
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mongodb_find_one",
    description: "Find and retrieve a single document from a MongoDB collection",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        query: {
          type: "string",
          description: "MongoDB query filter as JSON string",
          default: "{}",
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mongodb_aggregate",
    description: "Execute aggregation pipelines for complex data analysis, grouping, joins, and transformations. Use mongodb_get_relationships to discover relationship paths for $lookup stages. Set autoJoin to true to automatically generate $lookup stages based on the relationship matrix.",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        pipeline: {
          type: "string",
          description: "Aggregation pipeline as JSON array string (e.g., '[{\"$match\": {\"status\": \"active\"}}, {\"$group\": {\"_id\": \"$type\", \"count\": {\"$sum\": 1}}}]')",
        },
        autoJoin: {
          type: "boolean",
          description: "If true, automatically generate $lookup stages based on relationship matrix. Requires specifying targetCollections.",
          default: false,
        },
        targetCollections: {
          type: "string",
          description: "Comma-separated list of collections to join when autoJoin is true (e.g., 'products,market_segments')",
        },
      },
      required: ["collection", "pipeline"],
    },
  },
  {
    name: "mongodb_count_documents",
    description: "Count documents in a collection matching a query filter",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        query: {
          type: "string",
          description: "MongoDB query filter as JSON string",
          default: "{}",
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mongodb_distinct",
    description: "Get distinct values for a field across documents in a collection",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        field: {
          type: "string",
          description: "Field name to get distinct values for",
        },
        query: {
          type: "string",
          description: "Optional query filter as JSON string",
          default: "{}",
        },
      },
      required: ["collection", "field"],
    },
  },
  {
    name: "mongodb_sample",
    description: "Get a random sample of documents from a collection for quick data exploration",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        size: {
          type: "number",
          description: "Number of random documents to return",
          default: 5,
        },
        query: {
          type: "string",
          description: "Optional pre-filter before sampling as JSON string",
          default: "{}",
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mongodb_list_indexes",
    description: "List all indexes on a collection to understand query optimization",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mongodb_stats",
    description: "Get detailed statistics for a database or collection including size, document count, index information",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name (optional, if not provided returns database stats)",
        },
      },
    },
  },
  {
    name: "mongodb_schema_analysis",
    description: "Analyze the schema structure of a collection by sampling documents and identifying field types and patterns",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        sampleSize: {
          type: "number",
          description: "Number of documents to sample for schema analysis",
          default: 100,
        },
      },
      required: ["collection"],
    },
  },
  {
    name: "mongodb_find_references",
    description: "Find all references to a given object ID across all collections, searching recursively through nested objects and arrays. Returns collection names, field paths, document counts, and sample documents.",
    inputSchema: {
      type: "object",
      properties: {
        id: {
          type: "string",
          description: "The _id value to search for (ObjectId or string)",
        },
        sourceCollection: {
          type: "string",
          description: "Optional: Collection name where the source document exists (will skip searching this document itself)",
        },
        maxResults: {
          type: "number",
          description: "Maximum number of sample documents to return per collection/field",
          default: 10,
        },
      },
      required: ["id"],
    },
  },
  {
    name: "mongodb_find_by_id",
    description: "Retrieve a document by its MongoDB ObjectId or string ID",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        id: {
          type: "string",
          description: "The _id value (ObjectId or string)",
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "id"],
    },
  },
  {
    name: "mongodb_find_by_name",
    description: "Find documents by name field (case-insensitive by default)",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        name: {
          type: "string",
          description: "Name value to search for",
        },
        nameField: {
          type: "string",
          description: "Field name to search in (default: 'name')",
          default: "name",
        },
        exactMatch: {
          type: "boolean",
          description: "If true, use exact match; if false, use case-insensitive regex",
          default: false,
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "name"],
    },
  },
  {
    name: "mongodb_find_in_array",
    description: "Find documents where a field value is in a provided array of values",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        field: {
          type: "string",
          description: "Field name to search",
        },
        values: {
          type: "string",
          description: "Array of values as JSON string (e.g., '[\"value1\", \"value2\"]' or '[ObjectId(\"...\"), ObjectId(\"...\")]')",
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "field", "values"],
    },
  },
  {
    name: "mongodb_field_exists",
    description: "Find documents where a specific field exists or doesn't exist",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        field: {
          type: "string",
          description: "Field name to check",
        },
        exists: {
          type: "boolean",
          description: "If true, find documents where field exists; if false, find where it doesn't exist",
          default: true,
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "field"],
    },
  },
  {
    name: "mongodb_regex_search",
    description: "Search documents using regular expressions for pattern matching",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        field: {
          type: "string",
          description: "Field name to search",
        },
        pattern: {
          type: "string",
          description: "Regular expression pattern",
        },
        options: {
          type: "string",
          description: "Regex options (i=case-insensitive, m=multiline, s=dotall, x=extended). Default: 'i'",
          default: "i",
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "field", "pattern"],
    },
  },
  {
    name: "mongodb_date_range_query",
    description: "Find documents within a date range",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        dateField: {
          type: "string",
          description: "Date field name",
        },
        startDate: {
          type: "string",
          description: "Start date (ISO 8601 string or 'YYYY-MM-DD')",
        },
        endDate: {
          type: "string",
          description: "End date (ISO 8601 string or 'YYYY-MM-DD')",
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        sort: {
          type: "string",
          description: "Sort order as JSON string (e.g., '{\"dateField\": -1}')",
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "dateField", "startDate", "endDate"],
    },
  },
  {
    name: "mongodb_array_contains",
    description: "Find documents where an array field contains specific values",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        arrayField: {
          type: "string",
          description: "Array field name",
        },
        values: {
          type: "string",
          description: "Array of values to search for as JSON string (e.g., '[\"value1\", \"value2\"]')",
        },
        matchAll: {
          type: "boolean",
          description: "If true, array must contain all values ($all); if false, array must contain any value ($in)",
          default: false,
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return",
          default: 20,
        },
        projection: {
          type: "string",
          description: "Fields to include/exclude as JSON string",
        },
      },
      required: ["collection", "arrayField", "values"],
    },
  },
  {
    name: "mongodb_validate_query",
    description: "Validate a MongoDB query syntax without executing it",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        query: {
          type: "string",
          description: "MongoDB query filter as JSON string to validate",
        },
      },
      required: ["collection", "query"],
    },
  },
  {
    name: "mongodb_find_related",
    description: "Find related documents using the relationship matrix. Efficiently queries related collections based on known relationships.",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Source collection name",
        },
        id: {
          type: "string",
          description: "The _id value of the source document",
        },
        relationshipType: {
          type: "string",
          description: "Optional: Filter by relationship type (e.g., 'products', 'entities', 'market_segments'). If not provided, returns all related documents.",
        },
        limit: {
          type: "number",
          description: "Maximum number of related documents to return per relationship",
          default: 20,
        },
      },
      required: ["collection", "id"],
    },
  },
  {
    name: "mongodb_traverse_relationship",
    description: "Navigate relationship graph efficiently. Follows relationship paths using the relationship matrix.",
    inputSchema: {
      type: "object",
      properties: {
        startCollection: {
          type: "string",
          description: "Starting collection name",
        },
        startId: {
          type: "string",
          description: "The _id value of the starting document",
        },
        relationshipPath: {
          type: "string",
          description: "Relationship path to traverse (e.g., 'products.product_features' or 'entities.products')",
        },
        limit: {
          type: "number",
          description: "Maximum number of documents to return at each level",
          default: 20,
        },
      },
      required: ["startCollection", "startId", "relationshipPath"],
    },
  },
  {
    name: "mongodb_relationship_stats",
    description: "Get relationship statistics for a document. Shows how many references exist for a given ID across collections using the relationship matrix.",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
        id: {
          type: "string",
          description: "The _id value to get statistics for",
        },
      },
      required: ["collection", "id"],
    },
  },
  {
    name: "mongodb_get_relationships",
    description: "Get relationship information for a collection. Shows what collections it references and what collections reference it.",
    inputSchema: {
      type: "object",
      properties: {
        collection: {
          type: "string",
          description: "Collection name",
        },
      },
      required: ["collection"],
    },
  },
];

// Register tool handlers
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: tools,
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  await connectToMongoDB();
  
  const { name, arguments: args } = request.params;
  
  if (!args) {
    throw new Error("Tool arguments are required");
  }
  
  try {
    // Always use the default database (link_testing)
    switch (name) {
      case "mongodb_list_databases":
        // Only return information about the link_testing database
        const dbStats = await db.stats();
        const dbInfo = {
          name: DEFAULT_DATABASE,
          collections: dbStats.collections,
          objects: dbStats.objects,
          dataSize: dbStats.dataSize,
          storageSize: dbStats.storageSize,
          indexes: dbStats.indexes,
          indexSize: dbStats.indexSize,
        };
        
        return {
          content: [
            {
              type: "text",
              text: `Database: ${DEFAULT_DATABASE}\n${formatMongoResult(dbInfo)}`,
            },
          ],
        };
        
      case "mongodb_list_collections":
        const collections = await db.listCollections().toArray();
        
        if (args.includeStats) {
          const collectionsWithStats = await Promise.all(
            collections.map(async (col) => {
              try {
                const stats = await db.collection(col.name).countDocuments();
                return {
                  name: col.name,
                  type: col.type,
                  documentCount: stats,
                };
              } catch (e) {
                return col;
              }
            })
          );
          return {
            content: [
              {
                type: "text",
                text: `Found ${collections.length} collections in database '${DEFAULT_DATABASE}':\n${formatMongoResult(collectionsWithStats)}`,
              },
            ],
          };
        }
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${collections.length} collections in database '${DEFAULT_DATABASE}':\n${formatMongoResult(collections.map(c => c.name))}`,
            },
          ],
        };
        
      case "mongodb_find":
        const findQuery = args.query ? parseJsonQuery(args.query as string) : {};
        const findProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        const findSort = args.sort ? parseJsonQuery(args.sort as string) : undefined;
        
        let cursor = db.collection(args.collection as string).find(findQuery);
        
        if (findProjection) cursor = cursor.project(findProjection);
        if (findSort) cursor = cursor.sort(findSort);
        if (args.skip) cursor = cursor.skip(args.skip as number);
        if (args.limit) cursor = cursor.limit(args.limit as number);
        
        const documents = await cursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${documents.length} documents (query: ${args.query || '{}'}${args.limit ? `, limited to ${args.limit}` : ''}):\n${formatMongoResult(documents)}`,
            },
          ],
        };
        
      case "mongodb_find_one":
        const findOneQuery = args.query ? parseJsonQuery(args.query as string) : {};
        const findOneProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        
        const document = await db.collection(args.collection as string).findOne(
          findOneQuery,
          findOneProjection ? { projection: findOneProjection } : {}
        );
        
        return {
          content: [
            {
              type: "text",
              text: document ? `Found document:\n${formatMongoResult(document)}` : "No document found matching the query",
            },
          ],
        };
        
      case "mongodb_aggregate":
        let pipeline = parseJsonQuery(args.pipeline as string);
        const autoJoin = args.autoJoin as boolean || false;
        const targetCollections = args.targetCollections as string | undefined;
        
        // If autoJoin is enabled, generate $lookup stages
        if (autoJoin && targetCollections) {
          const sourceCollection = args.collection as string;
          const targetCols = targetCollections.split(',').map(c => c.trim());
          const lookupStages: any[] = [];
          
          for (const targetCol of targetCols) {
            // Find relationship from sourceCollection to targetCol
            const relationships = RELATIONSHIP_MAP[sourceCollection];
            if (relationships) {
              const relationship = relationships.find(rel => rel.sourceCollection === targetCol);
              if (relationship && relationship.fieldPaths.length > 0) {
                // Use the first field path for the lookup
                const fieldPath = relationship.fieldPaths[0];
                const isArray = relationship.relationshipTypes.some(rt => rt.includes("array") || rt.includes("many"));
                
                // Determine local and foreign fields
                let localField = fieldPath;
                if (fieldPath.includes('.')) {
                  // For nested paths, extract the field name
                  const parts = fieldPath.split('.');
                  localField = parts[parts.length - 1];
                }
                
                // Build lookup stage
                if (isArray) {
                  // For array fields, unwind first then lookup
                  lookupStages.push({
                    $lookup: {
                      from: targetCol,
                      localField: `${localField}._id`,
                      foreignField: "_id",
                      as: `joined_${targetCol}`,
                    },
                  });
                } else {
                  lookupStages.push({
                    $lookup: {
                      from: targetCol,
                      localField: `${localField}._id`,
                      foreignField: "_id",
                      as: `joined_${targetCol}`,
                    },
                  });
                }
              }
            }
          }
          
          // Prepend lookup stages to the pipeline
          if (lookupStages.length > 0) {
            pipeline = [...lookupStages, ...pipeline];
          }
        }
        
        const aggregateResult = await db.collection(args.collection as string)
          .aggregate(pipeline)
          .toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Aggregation completed with ${aggregateResult.length} results${autoJoin ? ' (with auto-join)' : ''}:\n${formatMongoResult(aggregateResult)}`,
            },
          ],
        };
        
      case "mongodb_count_documents":
        const countQuery = args.query ? parseJsonQuery(args.query as string) : {};
        const count = await db.collection(args.collection as string).countDocuments(countQuery);
        
        const totalCount = await db.collection(args.collection as string).countDocuments();
        const queryInfo = args.query && args.query !== '{}' 
          ? ` matching query (${count} of ${totalCount} total)`
          : '';
        
        return {
          content: [
            {
              type: "text",
              text: `Document count${queryInfo}: ${count}`,
            },
          ],
        };
        
      case "mongodb_distinct":
        const distinctQuery = args.query ? parseJsonQuery(args.query as string) : {};
        const distinctValues = await db.collection(args.collection as string)
          .distinct(args.field as string, distinctQuery);
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${distinctValues.length} distinct values for field '${args.field}':\n${formatMongoResult(distinctValues)}`,
            },
          ],
        };
        
      case "mongodb_sample":
        const sampleQuery = args.query ? parseJsonQuery(args.query as string) : {};
        const samplePipeline: any[] = [];
        
        // Add match stage if query is provided
        if (args.query && args.query !== '{}') {
          samplePipeline.push({ $match: sampleQuery });
        }
        
        // Add sample stage
        samplePipeline.push({ $sample: { size: args.size as number || 5 } });
        
        const sampleResult = await db.collection(args.collection as string)
          .aggregate(samplePipeline)
          .toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Random sample of ${sampleResult.length} documents:\n${formatMongoResult(sampleResult)}`,
            },
          ],
        };
        
      case "mongodb_list_indexes":
        const indexes = await db.collection(args.collection as string).indexes();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${indexes.length} indexes on collection '${args.collection}':\n${formatMongoResult(indexes.map(idx => ({
                name: idx.name,
                key: idx.key,
                unique: idx.unique || false,
                sparse: idx.sparse || false,
                background: idx.background || false,
              })))}`,
            },
          ],
        };
        
      case "mongodb_stats":
        if (args.collection) {
          const collStats = await db.command({ collStats: args.collection });
          return {
            content: [
              {
                type: "text",
                text: `Collection '${args.collection}' statistics in database '${DEFAULT_DATABASE}':\n${formatMongoResult({
                  count: collStats.count,
                  size: collStats.size,
                  avgObjSize: collStats.avgObjSize,
                  storageSize: collStats.storageSize,
                  totalIndexSize: collStats.totalIndexSize,
                  indexSizes: collStats.indexSizes,
                  nindexes: collStats.nindexes,
                })}`,
              },
            ],
          };
        } else {
          const dbStats = await db.stats();
          return {
            content: [
              {
                type: "text",
                text: `Database '${DEFAULT_DATABASE}' statistics:\n${formatMongoResult({
                  collections: dbStats.collections,
                  objects: dbStats.objects,
                  avgObjSize: dbStats.avgObjSize,
                  dataSize: dbStats.dataSize,
                  storageSize: dbStats.storageSize,
                  indexes: dbStats.indexes,
                  indexSize: dbStats.indexSize,
                })}`,
              },
            ],
          };
        }
        
      case "mongodb_schema_analysis":
        // Sample documents for schema analysis
        const sampleSize = args.sampleSize as number || 100;
        const samples = await db.collection(args.collection as string)
          .aggregate([{ $sample: { size: sampleSize } }])
          .toArray();
        
        if (samples.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `No documents found in collection '${args.collection}'`,
              },
            ],
          };
        }
        
        // Analyze schema structure
        const schemaMap = new Map<string, { types: Set<string>, count: number, examples: any[] }>();
        
        function analyzeObject(obj: any, prefix = '') {
          for (const [key, value] of Object.entries(obj)) {
            const fieldPath = prefix ? `${prefix}.${key}` : key;
            
            if (!schemaMap.has(fieldPath)) {
              schemaMap.set(fieldPath, { types: new Set(), count: 0, examples: [] });
            }
            
            const fieldInfo = schemaMap.get(fieldPath)!;
            fieldInfo.count++;
            
            const type = Array.isArray(value) ? 'array' 
              : value === null ? 'null'
              : typeof value === 'object' && value instanceof Date ? 'date'
              : typeof value === 'object' && value instanceof ObjectId ? 'ObjectId'
              : typeof value;
            
            fieldInfo.types.add(type);
            
            // Store up to 3 unique examples
            if (fieldInfo.examples.length < 3 && 
                !fieldInfo.examples.some(ex => JSON.stringify(ex) === JSON.stringify(value))) {
              fieldInfo.examples.push(value);
            }
            
            // Recursively analyze nested objects
            if (type === 'object' && value !== null && !(value instanceof Date) && !(value instanceof ObjectId)) {
              analyzeObject(value, fieldPath);
            }
          }
        }
        
        // Analyze all sampled documents
        samples.forEach(doc => analyzeObject(doc));
        
        // Format schema analysis results
        const schemaAnalysis = Array.from(schemaMap.entries())
          .sort((a, b) => b[1].count - a[1].count)
          .map(([field, info]) => ({
            field,
            types: Array.from(info.types),
            occurrences: info.count,
            frequency: `${((info.count / samples.length) * 100).toFixed(1)}%`,
            examples: info.examples.slice(0, 2),
          }));
        
        return {
          content: [
            {
              type: "text",
              text: `Schema analysis for collection '${args.collection}' (based on ${samples.length} documents):\n${formatMongoResult({
                totalDocumentsSampled: samples.length,
                uniqueFields: schemaAnalysis.length,
                fieldAnalysis: schemaAnalysis,
              })}`,
            },
          ],
        };
        
      case "mongodb_find_references":
        const targetId = args.id as string;
        const sourceCollection = args.sourceCollection as string | undefined;
        const maxResults = (args.maxResults as number) || 10;
        
        // Normalize target ID for comparison
        let targetObjectId: any;
        let normalizedTargetId: string;
        try {
          // Try to parse as ObjectId first
          targetObjectId = new ObjectId(targetId);
          normalizedTargetId = targetObjectId.toString();
        } catch {
          // If not a valid ObjectId, use as string
          targetObjectId = targetId;
          normalizedTargetId = targetId;
        }
        
        // Try to identify target collection type from sourceCollection parameter
        const targetCollectionType = sourceCollection || "unknown";
        
        // PHASE 1: Use relationship matrix for targeted queries
        const results: any[] = [];
        const collectionsSearchedWithMatrix = new Set<string>();
        
        // Get relationship info for target collection
        const relationshipInfo = RELATIONSHIP_MAP[targetCollectionType];
        
        if (relationshipInfo) {
          // First pass: Query known relationship field paths
          for (const rel of relationshipInfo) {
            const collectionName = rel.sourceCollection;
            
            // Skip source collection if specified
            if (sourceCollection && collectionName === sourceCollection) {
              continue;
            }
            
            collectionsSearchedWithMatrix.add(collectionName);
            
            try {
              const collection = db.collection(collectionName);
              const fieldReferences = new Map<string, {
                count: number;
                documentIds: any[];
                sampleDocuments: any[];
              }>();
              
              // Build queries for each field path
              for (const fieldPath of rel.fieldPaths) {
                const isArray = rel.relationshipTypes.some(rt => rt.includes("array") || rt.includes("many"));
                const query = buildRelationshipQuery(fieldPath, targetObjectId, isArray);
                
                // Count documents matching this query
                const count = await collection.countDocuments(query);
                
                if (count > 0) {
                  // Get sample documents
                  const sampleDocs = await collection.find(query)
                    .limit(maxResults)
                    .toArray();
                  
                  // Get all document IDs (limited for performance)
                  const docIds = await collection.find(query, { projection: { _id: 1 } })
                    .limit(1000)
                    .toArray();
                  
                  fieldReferences.set(fieldPath, {
                    count,
                    documentIds: docIds.map(d => normalizeId(d._id)),
                    sampleDocuments: sampleDocs,
                  });
                }
              }
              
              if (fieldReferences.size > 0) {
                results.push({
                  collection: collectionName,
                  searchMethod: "relationship-matrix",
                  referencesFound: Array.from(fieldReferences.entries()).map(([fieldPath, info]) => ({
                    fieldPath,
                    documentCount: info.count,
                    uniqueDocumentIds: info.documentIds.length,
                    sampleDocuments: info.sampleDocuments,
                  })),
                });
              }
            } catch (error) {
              // Skip collections that cause errors
              continue;
            }
          }
        }
        
        // PHASE 2: Fallback recursive search for collections not in relationship matrix
        const allCollections = await db.listCollections().toArray();
        const collectionsToSearchRecursively = allCollections.filter(
          col => !collectionsSearchedWithMatrix.has(col.name) && 
                 (!sourceCollection || col.name !== sourceCollection)
        );
        
        // Only do recursive search if we didn't find results or want comprehensive search
        if (results.length === 0 || collectionsToSearchRecursively.length > 0) {
          for (const collectionInfo of collectionsToSearchRecursively) {
            const collectionName = collectionInfo.name;
            
            try {
              const collection = db.collection(collectionName);
              const totalDocs = await collection.countDocuments();
              
              // For very large collections, use sampling
              const shouldSample = totalDocs > 10000;
              const sampleSize = shouldSample ? 5000 : totalDocs;
              
              let documents: any[];
              if (shouldSample) {
                documents = await collection.aggregate([{ $sample: { size: sampleSize } }]).toArray();
              } else {
                documents = await collection.find({}).limit(10000).toArray(); // Limit for performance
              }
              
              // Track references found in this collection
              const fieldReferences = new Map<string, {
                count: number;
                documentIds: any[];
                sampleDocuments: any[];
              }>();
              
              // Search each document
              for (const doc of documents) {
                // Skip the source document itself if it matches the target ID
                const docId = normalizeId(doc._id);
                if (sourceCollection && collectionName === sourceCollection && docId === normalizedTargetId) {
                  continue;
                }
                
                // Find all references in this document
                const matches = findReferencesRecursive(doc, normalizedTargetId);
                
                // Group matches by field path
                for (const fieldPath of matches) {
                  if (!fieldReferences.has(fieldPath)) {
                    fieldReferences.set(fieldPath, {
                      count: 0,
                      documentIds: [],
                      sampleDocuments: [],
                    });
                  }
                  
                  const refInfo = fieldReferences.get(fieldPath)!;
                  refInfo.count++;
                  
                  // Track document ID
                  if (!refInfo.documentIds.includes(docId)) {
                    refInfo.documentIds.push(docId);
                  }
                  
                  // Add sample document (up to maxResults)
                  if (refInfo.sampleDocuments.length < maxResults) {
                    // Check if we already have this document
                    const existingDoc = refInfo.sampleDocuments.find(
                      (d: any) => normalizeId(d._id) === docId
                    );
                    if (!existingDoc) {
                      refInfo.sampleDocuments.push(doc);
                    }
                  }
                }
              }
              
              // Add results for this collection if any references were found
              if (fieldReferences.size > 0) {
                results.push({
                  collection: collectionName,
                  searchMethod: "recursive-fallback",
                  totalDocumentsSearched: shouldSample ? `${sampleSize} (sampled from ${totalDocs})` : totalDocs,
                  referencesFound: Array.from(fieldReferences.entries()).map(([fieldPath, info]) => ({
                    fieldPath,
                    documentCount: info.count,
                    uniqueDocumentIds: info.documentIds.length,
                    sampleDocuments: info.sampleDocuments,
                  })),
                });
              }
            } catch (error) {
              // Skip collections that cause errors (e.g., system collections)
              continue;
            }
          }
        }
        
        if (results.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `No references found to ID '${targetId}' across all collections in database '${DEFAULT_DATABASE}'`,
              },
            ],
          };
        }
        
        return {
          content: [
            {
              type: "text",
              text: `Found references to ID '${targetId}' in ${results.length} collection(s):\n${formatMongoResult({
                targetId,
                database: DEFAULT_DATABASE,
                searchMethod: "hybrid (relationship-matrix + recursive-fallback)",
                collectionsWithReferences: results,
              })}`,
            },
          ],
        };
        
      case "mongodb_find_by_id":
        let findByIdId: any;
        try {
          // Try to parse as ObjectId first
          findByIdId = new ObjectId(args.id as string);
        } catch {
          // If not a valid ObjectId, use as string
          findByIdId = args.id as string;
        }
        
        const findByIdProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        const findByIdDoc = await db.collection(args.collection as string).findOne(
          { _id: findByIdId },
          findByIdProjection ? { projection: findByIdProjection } : {}
        );
        
        return {
          content: [
            {
              type: "text",
              text: findByIdDoc 
                ? `Found document with ID '${args.id}':\n${formatMongoResult(findByIdDoc)}`
                : `No document found with ID '${args.id}' in collection '${args.collection}'`,
            },
          ],
        };
        
      case "mongodb_find_by_name":
        const nameField = (args.nameField as string) || "name";
        const exactMatch = args.exactMatch as boolean || false;
        const findByNameProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        
        let nameQuery: any;
        if (exactMatch) {
          nameQuery = { [nameField]: args.name as string };
        } else {
          nameQuery = { [nameField]: { $regex: args.name as string, $options: "i" } };
        }
        
        let nameCursor = db.collection(args.collection as string).find(nameQuery);
        if (findByNameProjection) nameCursor = nameCursor.project(findByNameProjection);
        nameCursor = nameCursor.limit(args.limit as number || 20);
        
        const nameDocs = await nameCursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${nameDocs.length} document(s) ${exactMatch ? 'with exact match' : 'matching'} name '${args.name}' in field '${nameField}':\n${formatMongoResult(nameDocs)}`,
            },
          ],
        };
        
      case "mongodb_find_in_array":
        const inValues = parseJsonQuery(args.values as string);
        if (!Array.isArray(inValues)) {
          throw new Error("Values must be a JSON array");
        }
        
        const inQuery = { [args.field as string]: { $in: inValues } };
        const inProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        
        let inCursor = db.collection(args.collection as string).find(inQuery);
        if (inProjection) inCursor = inCursor.project(inProjection);
        inCursor = inCursor.limit(args.limit as number || 20);
        
        const inDocs = await inCursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${inDocs.length} document(s) where field '${args.field}' is in the provided array:\n${formatMongoResult(inDocs)}`,
            },
          ],
        };
        
      case "mongodb_field_exists":
        const existsValue = args.exists !== undefined ? (args.exists as boolean) : true;
        const existsQuery = { [args.field as string]: { $exists: existsValue } };
        const existsProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        
        let existsCursor = db.collection(args.collection as string).find(existsQuery);
        if (existsProjection) existsCursor = existsCursor.project(existsProjection);
        existsCursor = existsCursor.limit(args.limit as number || 20);
        
        const existsDocs = await existsCursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${existsDocs.length} document(s) where field '${args.field}' ${existsValue ? 'exists' : 'does not exist'}:\n${formatMongoResult(existsDocs)}`,
            },
          ],
        };
        
      case "mongodb_regex_search":
        const regexOptions = (args.options as string) || "i";
        const regexQuery = { 
          [args.field as string]: { 
            $regex: args.pattern as string, 
            $options: regexOptions 
          } 
        };
        const regexProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        
        let regexCursor = db.collection(args.collection as string).find(regexQuery);
        if (regexProjection) regexCursor = regexCursor.project(regexProjection);
        regexCursor = regexCursor.limit(args.limit as number || 20);
        
        const regexDocs = await regexCursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${regexDocs.length} document(s) matching pattern '${args.pattern}' in field '${args.field}':\n${formatMongoResult(regexDocs)}`,
            },
          ],
        };
        
      case "mongodb_date_range_query":
        // Parse dates
        const startDateObj = new Date(args.startDate as string);
        const endDateObj = new Date(args.endDate as string);
        
        if (isNaN(startDateObj.getTime()) || isNaN(endDateObj.getTime())) {
          throw new Error("Invalid date format. Use ISO 8601 format (e.g., '2024-01-01' or '2024-01-01T00:00:00Z')");
        }
        
        const dateQuery = {
          [args.dateField as string]: {
            $gte: startDateObj,
            $lte: endDateObj,
          },
        };
        
        const dateProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        const dateSort = args.sort ? parseJsonQuery(args.sort as string) : undefined;
        
        let dateCursor = db.collection(args.collection as string).find(dateQuery);
        if (dateProjection) dateCursor = dateCursor.project(dateProjection);
        if (dateSort) dateCursor = dateCursor.sort(dateSort);
        dateCursor = dateCursor.limit(args.limit as number || 20);
        
        const dateDocs = await dateCursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${dateDocs.length} document(s) in date range ${args.startDate} to ${args.endDate} for field '${args.dateField}':\n${formatMongoResult(dateDocs)}`,
            },
          ],
        };
        
      case "mongodb_array_contains":
        const arrayValues = parseJsonQuery(args.values as string);
        if (!Array.isArray(arrayValues)) {
          throw new Error("Values must be a JSON array");
        }
        
        const matchAll = args.matchAll as boolean || false;
        const arrayQuery = matchAll
          ? { [args.arrayField as string]: { $all: arrayValues } }
          : { [args.arrayField as string]: { $in: arrayValues } };
        
        const arrayProjection = args.projection ? parseJsonQuery(args.projection as string) : undefined;
        
        let arrayCursor = db.collection(args.collection as string).find(arrayQuery);
        if (arrayProjection) arrayCursor = arrayCursor.project(arrayProjection);
        arrayCursor = arrayCursor.limit(args.limit as number || 20);
        
        const arrayDocs = await arrayCursor.toArray();
        
        return {
          content: [
            {
              type: "text",
              text: `Found ${arrayDocs.length} document(s) where array field '${args.arrayField}' ${matchAll ? 'contains all' : 'contains any'} of the values:\n${formatMongoResult(arrayDocs)}`,
            },
          ],
        };
        
      case "mongodb_validate_query":
        try {
          const validateQuery = parseJsonQuery(args.query as string);
          
          // Try to create a cursor to validate the query (without executing)
          const validateCollection = db.collection(args.collection as string);
          
          // Use explain to validate without executing
          const explainResult = await validateCollection.find(validateQuery).limit(0).explain("executionStats");
          
          return {
            content: [
              {
                type: "text",
                text: `Query is valid:\n${formatMongoResult({
                  valid: true,
                  query: validateQuery,
                  collection: args.collection,
                  executionStats: explainResult.executionStats,
                })}`,
              },
            ],
          };
        } catch (error) {
          return {
            content: [
              {
                type: "text",
                text: `Query validation failed:\n${formatMongoResult({
                  valid: false,
                  error: error instanceof Error ? error.message : String(error),
                  query: args.query,
                  collection: args.collection,
                })}`,
              },
            ],
          };
        }
        
      case "mongodb_find_related":
        const findRelatedId = args.id as string;
        const relationshipType = args.relationshipType as string | undefined;
        const findRelatedLimit = (args.limit as number) || 20;
        
        // Parse ID
        let findRelatedObjectId: any;
        try {
          findRelatedObjectId = new ObjectId(findRelatedId);
        } catch {
          findRelatedObjectId = findRelatedId;
        }
        
        // Get relationship info for source collection
        const findRelatedSourceCollection = args.collection as string;
        const sourceRelationships = RELATIONSHIP_MAP[findRelatedSourceCollection];
        
        if (!sourceRelationships || sourceRelationships.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `No known relationships found for collection '${findRelatedSourceCollection}'. Use mongodb_get_relationships to see available relationships.`,
              },
            ],
          };
        }
        
        const relatedResults: any[] = [];
        
        // Find outbound relationships (what this collection references)
        // RELATIONSHIP_MAP[sourceCollection] contains relationships where sourceCollection references other collections
        const outboundRelationships = RELATIONSHIP_MAP[findRelatedSourceCollection];
        
        if (outboundRelationships) {
          // Get the source document first
          const sourceDoc = await db.collection(findRelatedSourceCollection).findOne({ _id: findRelatedObjectId });
          
          if (!sourceDoc) {
            return {
              content: [
                {
                  type: "text",
                  text: `Document with ID '${findRelatedId}' not found in collection '${findRelatedSourceCollection}'`,
                },
              ],
            };
          }
          
          // Process each outbound relationship
          for (const rel of outboundRelationships) {
            const targetCollection = rel.sourceCollection;
            
            // Filter by relationshipType if specified
            if (relationshipType && targetCollection !== relationshipType) {
              continue;
            }
            
            try {
              const targetCollectionObj = db.collection(targetCollection);
              
              // Extract referenced IDs from the field paths
              for (const fieldPath of rel.fieldPaths) {
                const fieldValue = getNestedValue(sourceDoc, fieldPath);
                if (fieldValue) {
                  const referencedIds = Array.isArray(fieldValue) 
                    ? fieldValue.map((item: any) => {
                        if (item && typeof item === 'object') {
                          return item._id || item;
                        }
                        return item;
                      })
                    : [fieldValue?._id || fieldValue];
                  
                  const validIds = referencedIds.filter((id: any) => id !== null && id !== undefined);
                  
                  if (validIds.length > 0) {
                    // Convert to ObjectIds where needed
                    const objectIds = validIds.map((id: any) => {
                      try {
                        return id instanceof ObjectId ? id : new ObjectId(id);
                      } catch {
                        return id;
                      }
                    });
                    
                    const relatedDocs = await targetCollectionObj.find({
                      _id: { $in: objectIds }
                    }).limit(findRelatedLimit).toArray();
                    
                    if (relatedDocs.length > 0) {
                      relatedResults.push({
                        targetCollection,
                        relationshipField: fieldPath,
                        relationshipType: rel.relationshipTypes.join(", "),
                        documents: relatedDocs,
                        count: relatedDocs.length,
                      });
                    }
                  }
                }
              }
            } catch (error) {
              continue;
            }
          }
        }
        
        if (relatedResults.length === 0) {
          return {
            content: [
              {
                type: "text",
                text: `No related documents found for document '${findRelatedId}' in collection '${findRelatedSourceCollection}'${relationshipType ? ` with relationship type '${relationshipType}'` : ''}`,
              },
            ],
          };
        }
        
        return {
          content: [
            {
              type: "text",
              text: `Found related documents for '${findRelatedId}' in collection '${findRelatedSourceCollection}':\n${formatMongoResult({
                sourceCollection: findRelatedSourceCollection,
                sourceId: findRelatedId,
                relationships: relatedResults,
              })}`,
            },
          ],
        };
        
      case "mongodb_traverse_relationship":
        const traverseStartId = args.startId as string;
        const relationshipPath = (args.relationshipPath as string).split('.');
        const traverseLimit = (args.limit as number) || 20;
        
        // Parse start ID
        let traverseObjectId: any;
        try {
          traverseObjectId = new ObjectId(traverseStartId);
        } catch {
          traverseObjectId = traverseStartId;
        }
        
        const traversalResults: any[] = [];
        let currentCollection = args.startCollection as string;
        let currentIds: any[] = [traverseObjectId];
        
        for (let i = 0; i < relationshipPath.length; i++) {
          const nextCollection = relationshipPath[i];
          const relationships = RELATIONSHIP_MAP[nextCollection];
          
          if (!relationships) {
            break;
          }
          
          // Find relationship from currentCollection to nextCollection
          const relationship = relationships.find(rel => rel.sourceCollection === currentCollection);
          
          if (!relationship) {
            break;
          }
          
          // Get documents from current collection
          const currentDocs = await db.collection(currentCollection).find({
            _id: { $in: currentIds }
          }).toArray();
          
          // Extract referenced IDs
          const nextIds: any[] = [];
          for (const doc of currentDocs) {
            for (const fieldPath of relationship.fieldPaths) {
              const fieldValue = getNestedValue(doc, fieldPath);
              if (fieldValue) {
                const ids = Array.isArray(fieldValue)
                  ? fieldValue.map((item: any) => item?._id || item)
                  : [fieldValue?._id || fieldValue];
                nextIds.push(...ids.filter((id: any) => id !== null && id !== undefined));
              }
            }
          }
          
          if (nextIds.length === 0) {
            break;
          }
          
          // Get documents from next collection
          const nextDocs = await db.collection(nextCollection).find({
            _id: { $in: [...new Set(nextIds.map(id => id instanceof ObjectId ? id : new ObjectId(id)))] }
          }).limit(traverseLimit).toArray();
          
          traversalResults.push({
            level: i + 1,
            collection: nextCollection,
            documents: nextDocs,
            count: nextDocs.length,
          });
          
          currentCollection = nextCollection;
          currentIds = nextIds.slice(0, traverseLimit);
        }
        
        return {
          content: [
            {
              type: "text",
              text: `Traversed relationship path '${args.relationshipPath}' starting from '${traverseStartId}' in '${args.startCollection}':\n${formatMongoResult({
                startCollection: args.startCollection,
                startId: traverseStartId,
                path: args.relationshipPath,
                traversal: traversalResults,
              })}`,
            },
          ],
        };
        
      case "mongodb_relationship_stats":
        const statsId = args.id as string;
        const statsCollection = args.collection as string;
        
        // Parse ID
        let statsObjectId: any;
        try {
          statsObjectId = new ObjectId(statsId);
        } catch {
          statsObjectId = statsId;
        }
        
        // Get relationships for this collection
        const statsRelationships = RELATIONSHIP_MAP[statsCollection];
        const statsResults: any = {
          collection: statsCollection,
          documentId: statsId,
          inboundRelationships: [],
          outboundRelationships: [],
        };
        
        // Find inbound relationships (what references this collection)
        for (const [targetCollection, relationships] of Object.entries(RELATIONSHIP_MAP)) {
          if (targetCollection === statsCollection) {
            for (const rel of relationships) {
              try {
                const sourceCollection = db.collection(rel.sourceCollection);
                let totalCount = 0;
                
                for (const fieldPath of rel.fieldPaths) {
                  const isArray = rel.relationshipTypes.some(rt => rt.includes("array") || rt.includes("many"));
                  const query = buildRelationshipQuery(fieldPath, statsObjectId, isArray);
                  const count = await sourceCollection.countDocuments(query);
                  totalCount += count;
                }
                
                if (totalCount > 0) {
                  statsResults.inboundRelationships.push({
                    referencedBy: rel.sourceCollection,
                    fieldPaths: rel.fieldPaths,
                    totalReferences: totalCount,
                  });
                }
              } catch (error) {
                continue;
              }
            }
          }
        }
        
        // Find outbound relationships (what this collection references)
        if (statsRelationships) {
          const sourceDoc = await db.collection(statsCollection).findOne({ _id: statsObjectId });
          if (sourceDoc) {
            for (const rel of statsRelationships) {
              const referencedCounts: Record<string, number> = {};
              
              for (const fieldPath of rel.fieldPaths) {
                const fieldValue = getNestedValue(sourceDoc, fieldPath);
                if (fieldValue) {
                  const referencedIds = Array.isArray(fieldValue)
                    ? fieldValue.map((item: any) => item?._id || item)
                    : [fieldValue?._id || fieldValue];
                  
                  const uniqueIds = [...new Set(referencedIds.filter((id: any) => id !== null && id !== undefined))];
                  referencedCounts[rel.sourceCollection] = (referencedCounts[rel.sourceCollection] || 0) + uniqueIds.length;
                }
              }
              
              if (referencedCounts[rel.sourceCollection] > 0) {
                statsResults.outboundRelationships.push({
                  references: rel.sourceCollection,
                  fieldPaths: rel.fieldPaths,
                  referencedCount: referencedCounts[rel.sourceCollection],
                });
              }
            }
          }
        }
        
        return {
          content: [
            {
              type: "text",
              text: `Relationship statistics for document '${statsId}' in collection '${statsCollection}':\n${formatMongoResult(statsResults)}`,
            },
          ],
        };
        
      case "mongodb_get_relationships":
        const getRelCollection = args.collection as string;
        
        const inbound: any[] = [];
        const outbound: any[] = [];
        
        // Find inbound relationships (what references this collection)
        for (const [targetCollection, relationships] of Object.entries(RELATIONSHIP_MAP)) {
          if (targetCollection === getRelCollection) {
            for (const rel of relationships) {
              inbound.push({
                referencedBy: rel.sourceCollection,
                fieldPaths: rel.fieldPaths,
                relationshipTypes: rel.relationshipTypes,
              });
            }
          }
        }
        
        // Find outbound relationships (what this collection references)
        const getRelOutboundRelationships = RELATIONSHIP_MAP[getRelCollection];
        if (getRelOutboundRelationships) {
          for (const rel of getRelOutboundRelationships) {
            outbound.push({
              references: rel.sourceCollection,
              fieldPaths: rel.fieldPaths,
              relationshipTypes: rel.relationshipTypes,
            });
          }
        }
        
        return {
          content: [
            {
              type: "text",
              text: `Relationship information for collection '${getRelCollection}':\n${formatMongoResult({
                collection: getRelCollection,
                inboundRelationships: inbound.length > 0 ? inbound : "None",
                outboundRelationships: outbound.length > 0 ? outbound : "None",
              })}`,
            },
          ],
        };
        
      default:
        throw new Error(`Unknown tool: ${name}`);
    }
  } catch (error) {
    return {
      content: [
        {
          type: "text",
          text: `Error: ${error instanceof Error ? error.message : String(error)}`,
        },
      ],
    };
  }
});

// Start the server
async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MongoDB MCP Server (READ-ONLY) running on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
