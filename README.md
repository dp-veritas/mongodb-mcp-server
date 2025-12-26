# MongoDB MCP Server (Read-Only)

A secure, read-only Model Context Protocol (MCP) server that enables Large Language Models (LLMs) to query and analyze MongoDB databases without any risk of data modification.

## Read-Only by Design

This server provides **comprehensive read and analysis capabilities** while ensuring your data remains safe from any modifications. Perfect for:
- Data exploration and discovery
- Analytics and reporting
- Schema analysis
- Performance monitoring
- Safe production database access

## Features

### Data Exploration
- **Query Documents** - Find documents with complex queries, projections, and sorting
- **Sample Data** - Get random samples for quick data exploration
- **Distinct Values** - Find unique values across fields
- **Count Documents** - Count documents matching specific criteria

### Analytics & Aggregation
- **Aggregation Pipelines** - Execute complex data transformations and analysis with autoJoin feature
- **Schema Analysis** - Automatically analyze collection schemas and field types
- **Statistics** - Get detailed database and collection statistics

### Database Discovery
- **List Databases** - Explore all databases with size and collection counts
- **List Collections** - View collections with document counts
- **List Indexes** - Understand query optimization with index information

### Relationship Discovery (NEW)
- **Find References** - Discover where an object ID is referenced across collections (optimized with relationship matrix)
- **Find Related** - Efficiently query related documents using known relationships
- **Traverse Relationships** - Navigate relationship graphs (e.g., entity → products → features)
- **Relationship Stats** - Get statistics on how documents are connected
- **Get Relationships** - Discover available relationships for any collection

### Specialized Querying (NEW)
- **Find by ID** - Direct ID lookups
- **Find by Name** - Name-based searches with flexible matching
- **Array Queries** - Search within arrays (`$in`, `$all`)
- **Field Existence** - Find documents with/without specific fields
- **Regex Search** - Pattern matching with regular expressions
- **Date Range** - Time-based filtering
- **Query Validation** - Test query syntax before execution

## Setup

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure MongoDB Connection

Set environment variables for your MongoDB connection:

```bash
# Required: MongoDB connection URI
export MONGODB_URI="mongodb://localhost:27017"
# or for MongoDB Atlas:
# export MONGODB_URI="mongodb+srv://username:password@cluster.mongodb.net/"

# Optional: Default database name (defaults to "test")
export MONGODB_DATABASE="myapp"
```

**Security Tip**: For production databases, use a MongoDB user with **read-only permissions**:
```javascript
// MongoDB user creation example (run in MongoDB shell)
db.createUser({
  user: "readonly_user",
  pwd: "secure_password",
  roles: [{ role: "read", db: "myapp" }]
})
```

### 3. Build the Server

```bash
npm run build
```

### 4. Configure Your AI Client

#### Option A: Claude Desktop

Add the server to your Claude Desktop configuration file:

**macOS**: `~/Library/Application Support/Claude/claude_desktop_config.json`
**Windows**: `%APPDATA%\Claude\claude_desktop_config.json`

```json
{
  "mcpServers": {
    "mongodb-readonly": {
      "command": "node",
      "args": ["/path/to/mongodb-mcp-server/dist/index.js"],
      "env": {
        "MONGODB_URI": "mongodb://readonly_user:password@localhost:27017/myapp",
        "MONGODB_DATABASE": "myapp"
      }
    }
  }
}
```

#### Option B: Cursor

Add the server to your Cursor MCP settings file:

**macOS**: `~/.cursor/mcp_settings.json`
**Windows**: `%USERPROFILE%\.cursor\mcp_settings.json`

```json
{
  "mcpServers": {
    "mongodb-readonly": {
      "command": "node",
      "args": ["/path/to/mongodb-mcp-server/dist/index.js"],
      "env": {
        "MONGODB_URI": "mongodb://readonly_user:password@localhost:27017/myapp",
        "MONGODB_DATABASE": "myapp"
      }
    }
  }
}
```

**Note**: Replace `/path/to/mongodb-mcp-server` with the actual path where you saved this project.

After configuring, restart Claude Desktop or Cursor for the changes to take effect.

### 5. Test the Server

You can test the server using the MCP Inspector:

```bash
npm test
```

## Usage Examples

Once configured, you can ask Claude to analyze your MongoDB database:

### Data Exploration
- "Show me 5 random documents from the users collection"
- "Find all distinct values in the 'status' field"
- "Count how many documents match each status value"

### Querying
- "Find all users with age greater than 25"
- "Show me products with price between 100 and 500"
- "Find the user with email john@example.com"
- "Get the first 10 orders sorted by date descending"

### Analytics & Aggregation
- "Group products by category and show the average price for each"
- "Calculate total sales by month for 2024"
- "Find the top 5 customers by order count"
- "Show me the distribution of user ages in 5-year buckets"

### Schema Analysis
- "Analyze the schema of the users collection"
- "What fields are present in the products collection?"
- "Show me sample values for each field in the orders collection"

### Statistics & Monitoring
- "Show statistics for the production database"
- "How much storage is each collection using?"
- "List all indexes on the orders collection"
- "Show me database growth statistics"

### Relationship Discovery
- "Find all references to entity ID '507f1f77bcf86cd799439011'"
- "What documents are related to this product?"
- "Traverse from entity to products to product features"
- "Show me relationship statistics for this document"
- "What collections reference the entities collection?"

### Specialized Queries
- "Find the document with ID '507f1f77bcf86cd799439011'"
- "Find entities named 'Google'"
- "Find all products where tags contain 'AI'"
- "Find documents where the 'status' field exists"
- "Search for entities matching pattern 'Tech.*'"
- "Get all orders from January 2024"

## Available Tools (Read-Only)

### Database & Collection Discovery (2 tools)
1. **`mongodb_list_databases`** - List all databases with statistics
2. **`mongodb_list_collections`** - List collections with document counts (optional stats)

### Document Querying (4 tools)
3. **`mongodb_find`** - Query documents with full MongoDB query syntax, projections, sorting, and pagination
4. **`mongodb_find_one`** - Find a single document matching criteria
5. **`mongodb_find_by_id`** - Direct lookup by ObjectId or string ID
6. **`mongodb_find_by_name`** - Find documents by name field (case-insensitive by default)

### Specialized Querying (6 tools)
7. **`mongodb_find_in_array`** - Find documents where a field value is in a provided array (`$in` operator)
8. **`mongodb_field_exists`** - Find documents where a field exists or doesn't exist (`$exists` operator)
9. **`mongodb_regex_search`** - Pattern matching using regular expressions
10. **`mongodb_date_range_query`** - Find documents within a date range (`$gte`/`$lte`)
11. **`mongodb_array_contains`** - Find documents where an array field contains values (`$in` or `$all`)
12. **`mongodb_validate_query`** - Validate query syntax without executing

### Aggregation & Analysis (3 tools)
13. **`mongodb_aggregate`** - Run aggregation pipelines for complex analysis (with autoJoin feature)
14. **`mongodb_count_documents`** - Count documents matching a query
15. **`mongodb_distinct`** - Get distinct field values

### Data Exploration (3 tools)
16. **`mongodb_sample`** - Get random document samples for quick exploration
17. **`mongodb_schema_analysis`** - Analyze collection schema structure and field types
18. **`mongodb_stats`** - Get detailed database/collection statistics

### Index & Performance (1 tool)
19. **`mongodb_list_indexes`** - View collection indexes for query optimization

### Relationship Discovery (5 tools) - Optimized
20. **`mongodb_find_references`** - Find all references to an object ID across all collections (optimized with relationship matrix + recursive fallback)
21. **`mongodb_find_related`** - Find related documents using relationship matrix (efficient relationship queries)
22. **`mongodb_traverse_relationship`** - Navigate relationship graph efficiently (multi-level traversal)
23. **`mongodb_relationship_stats`** - Get relationship statistics for a document (reference counts)
24. **`mongodb_get_relationships`** - Get relationship information for a collection (inbound/outbound relationships)

## Working with ObjectIds

When querying documents with ObjectId fields:

```javascript
// In your queries to Claude:
"Find the document with _id ObjectId('507f1f77bcf86cd799439011')"
```

The server automatically handles ObjectId conversion in queries.

## Advanced Aggregation Examples

### Time-Series Analysis
```javascript
"Show me daily order totals for the last 30 days"
// Generates aggregation pipeline with $match, $group by date, and $sort
```

### Joins (Lookups)
```javascript
"Join orders with customer information and show top spenders"
// Uses $lookup to join collections
```

### Statistical Analysis
```javascript
"Calculate standard deviation of prices by product category"
// Uses $group with statistical operators
```

## Security Benefits

- **No Write Operations**: Cannot insert, update, or delete documents
- **No Schema Modifications**: Cannot create or drop indexes
- **No Database Changes**: Cannot create or drop databases/collections
- **Safe for Production**: Can be safely used on production databases
- **Audit-Friendly**: All operations are read-only and traceable

## Performance Considerations

- Default query limit is 20 documents (configurable per query)
- Aggregation pipelines should be optimized with proper indexing
- Use projections to limit returned fields for large documents
- Consider sampling for initial data exploration
- **Relationship tools are optimized**: `mongodb_find_references` uses relationship matrix for 10-100x faster queries
- Use `mongodb_get_relationships` to discover available relationship paths before querying
- The `autoJoin` feature in `mongodb_aggregate` automatically generates efficient `$lookup` stages

## Troubleshooting

### Connection Issues
- Verify MongoDB is accessible from your network
- Check connection string format
- Ensure proper authentication credentials
- For MongoDB Atlas, verify IP whitelist settings

### Query Performance
- Check if appropriate indexes exist using `mongodb_list_indexes`
- Use `mongodb_stats` to understand collection sizes
- Consider using `mongodb_sample` for initial exploration of large collections

### Authentication
- Ensure the MongoDB user has read permissions
- For MongoDB Atlas, use the connection string from the Atlas console
- Test connection with MongoDB Compass first

## License

MIT
