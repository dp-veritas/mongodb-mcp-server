// MongoDB Read-Only Operations Examples
// These examples show how to use the MCP server for data exploration and analysis

// ============================================
// 1. DATABASE & COLLECTION EXPLORATION
// ============================================

// List all databases with statistics:
// "Show me all databases with their sizes and collection counts"
// Returns: Database names, sizes, document counts, and collection counts

// List collections with statistics:
// "What collections are in the 'analytics' database with document counts?"
// Returns: Collection names with document counts

// Get database statistics:
// "Show me detailed statistics for the 'production' database"
// Returns: Storage size, index size, collection count, object count

// Get collection statistics:
// "What are the stats for the 'events' collection?"
// Returns: Document count, average document size, total size, index details


// ============================================
// 2. QUERYING & FINDING DOCUMENTS
// ============================================

// Find all documents (with pagination):
// "Show me the first 20 documents in the products collection"
// Query: {}, Limit: 20

// Find with simple filters:
// "Find all users where age is greater than 25"
// Query: {"age": {"$gt": 25}}

// Find with complex queries:
// "Find products where price is between 100 and 500 and category is 'electronics'"
// Query: {"price": {"$gte": 100, "$lte": 500}, "category": "electronics"}

// Find with text search:
// "Find all articles containing 'machine learning' in the title"
// Query: {"title": {"$regex": "machine learning", "$options": "i"}}

// Find with projection (select specific fields):
// "Show only name, email, and registration date for all active users"
// Query: {"status": "active"}
// Projection: {"name": 1, "email": 1, "registrationDate": 1, "_id": 0}

// Find with sorting:
// "Show the 10 most expensive products"
// Sort: {"price": -1}, Limit: 10

// Find with pagination:
// "Show products 21-40 sorted by creation date"
// Sort: {"createdAt": -1}, Skip: 20, Limit: 20

// Find by ObjectId:
// "Find the document with ID 507f1f77bcf86cd799439011"
// Query: {"_id": ObjectId("507f1f77bcf86cd799439011")}

// Find one document:
// "Find any user from Canada"
// Query: {"country": "Canada"}


// ============================================
// 3. DATA SAMPLING & EXPLORATION
// ============================================

// Get random samples:
// "Show me 5 random orders from the last month"
// Query: {"orderDate": {"$gte": "2024-10-01"}}
// Sample size: 5

// Get distinct values:
// "What are all the unique product categories?"
// Field: "category"

// Get distinct with filter:
// "What cities do our premium customers come from?"
// Field: "city"
// Query: {"tier": "premium"}

// Count documents:
// "How many pending orders do we have?"
// Query: {"status": "pending"}

// Count with complex conditions:
// "Count users who registered this year and made a purchase"
// Query: {"registrationDate": {"$gte": "2024-01-01"}, "purchaseCount": {"$gt": 0}}


// ============================================
// 4. SCHEMA ANALYSIS
// ============================================

// Analyze collection schema:
// "Analyze the schema structure of the 'customers' collection"
// Returns: Field names, types, occurrence frequency, and sample values

// Schema analysis with larger sample:
// "Analyze the products collection schema using 500 documents"
// Sample size: 500
// Returns: Comprehensive field analysis with type distribution


// ============================================
// 5. AGGREGATION PIPELINES
// ============================================

// Simple grouping and counting:
// "Count products by category"
const groupByCategory = [
  {
    "$group": {
      "_id": "$category",
      "count": {"$sum": 1}
    }
  },
  {
    "$sort": {"count": -1}
  }
];

// Calculate statistics:
// "Show average, min, and max prices by product category"
const priceStatsByCategory = [
  {
    "$group": {
      "_id": "$category",
      "avgPrice": {"$avg": "$price"},
      "minPrice": {"$min": "$price"},
      "maxPrice": {"$max": "$price"},
      "count": {"$sum": 1}
    }
  },
  {
    "$sort": {"avgPrice": -1}
  }
];

// Time-based aggregation:
// "Show daily sales totals for October 2024"
const dailySales = [
  {
    "$match": {
      "date": {
        "$gte": "2024-10-01T00:00:00Z",
        "$lt": "2024-11-01T00:00:00Z"
      }
    }
  },
  {
    "$group": {
      "_id": {"$dateToString": {"format": "%Y-%m-%d", "date": "$date"}},
      "totalSales": {"$sum": "$amount"},
      "orderCount": {"$sum": 1},
      "avgOrderValue": {"$avg": "$amount"}
    }
  },
  {
    "$sort": {"_id": 1}
  }
];

// Top N analysis:
// "Find top 5 customers by total purchase amount"
const topCustomers = [
  {
    "$group": {
      "_id": "$customerId",
      "totalSpent": {"$sum": "$amount"},
      "orderCount": {"$sum": 1}
    }
  },
  {
    "$sort": {"totalSpent": -1}
  },
  {
    "$limit": 5
  }
];

// Joining collections (lookup):
// "Get orders with customer details"
const ordersWithCustomers = [
  {
    "$limit": 10
  },
  {
    "$lookup": {
      "from": "customers",
      "localField": "customerId",
      "foreignField": "_id",
      "as": "customerInfo"
    }
  },
  {
    "$unwind": "$customerInfo"
  },
  {
    "$project": {
      "orderId": "$_id",
      "amount": 1,
      "date": 1,
      "customerName": "$customerInfo.name",
      "customerEmail": "$customerInfo.email"
    }
  }
];

// Distribution analysis:
// "Show age distribution in 10-year buckets"
const ageDistribution = [
  {
    "$bucket": {
      "groupBy": "$age",
      "boundaries": [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100],
      "default": "Other",
      "output": {
        "count": {"$sum": 1},
        "avgIncome": {"$avg": "$income"}
      }
    }
  }
];

// Percentile calculations:
// "Calculate price percentiles for products"
const pricePercentiles = [
  {
    "$group": {
      "_id": null,
      "prices": {"$push": "$price"}
    }
  },
  {
    "$project": {
      "median": {"$percentile": {"input": "$prices", "p": [0.5]}},
      "quartiles": {"$percentile": {"input": "$prices", "p": [0.25, 0.5, 0.75]}},
      "p90": {"$percentile": {"input": "$prices", "p": [0.9]}},
      "p99": {"$percentile": {"input": "$prices", "p": [0.99]}}
    }
  }
];

// Text search aggregation:
// "Find and rank articles by relevance to 'artificial intelligence'"
const textSearchPipeline = [
  {
    "$match": {
      "$text": {"$search": "artificial intelligence"}
    }
  },
  {
    "$project": {
      "title": 1,
      "author": 1,
      "score": {"$meta": "textScore"}
    }
  },
  {
    "$sort": {"score": {"$meta": "textScore"}}
  },
  {
    "$limit": 10
  }
];


// ============================================
// 6. INDEX ANALYSIS
// ============================================

// List all indexes:
// "Show me all indexes on the users collection"
// Returns: Index names, keys, and properties (unique, sparse, etc.)

// Analyze index usage:
// "Which indexes exist on the orders collection?"
// Returns: Index details for query optimization


// ============================================
// 7. PERFORMANCE ANALYSIS QUERIES
// ============================================

// Find slow queries (documents taking long to process):
// "Find orders that took more than 5 seconds to process"
// Query: {"processingTime": {"$gt": 5000}}

// Find large documents:
// "Find products with descriptions longer than 5000 characters"
// Query: {"$expr": {"$gt": [{"$strLenCP": "$description"}, 5000]}}

// Identify missing fields:
// "Find users without email addresses"
// Query: {"email": {"$exists": false}}

// Find duplicates:
// "Find duplicate email addresses in the users collection"
const findDuplicates = [
  {
    "$group": {
      "_id": "$email",
      "count": {"$sum": 1},
      "ids": {"$push": "$_id"}
    }
  },
  {
    "$match": {
      "count": {"$gt": 1}
    }
  }
];


// ============================================
// TIPS FOR EFFECTIVE DATA EXPLORATION
// ============================================

// 1. Start with sampling to understand data structure
// 2. Use schema analysis to identify available fields
// 3. Check indexes before running complex queries
// 4. Use projections to limit data transfer
// 5. Apply filters early in aggregation pipelines
// 6. Use count before retrieving large result sets
// 7. Leverage distinct to understand data variety
// 8. Combine multiple tools for comprehensive analysis

// COMMON PATTERNS:

// Quick data overview:
// 1. List collections
// 2. Get collection stats
// 3. Sample 5-10 documents
// 4. Analyze schema
// 5. Check indexes

// Performance investigation:
// 1. Get collection statistics
// 2. List indexes
// 3. Count documents with various filters
// 4. Test query performance with explain

// Data quality check:
// 1. Count total documents
// 2. Find documents with missing fields
// 3. Check for duplicates
// 4. Analyze field value distributions
// 5. Identify outliers
