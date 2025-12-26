#!/bin/bash

# MongoDB MCP Server Setup Script

echo "🚀 MongoDB MCP Server Setup"
echo "=========================="
echo ""

# Check if Node.js is installed
if ! command -v node &> /dev/null; then
    echo "❌ Node.js is not installed. Please install Node.js 16 or higher."
    echo "   Visit: https://nodejs.org/"
    exit 1
fi

echo "✅ Node.js version: $(node --version)"

# Check if npm is installed
if ! command -v npm &> /dev/null; then
    echo "❌ npm is not installed. Please install npm."
    exit 1
fi

echo "✅ npm version: $(npm --version)"
echo ""

# Install dependencies
echo "📦 Installing dependencies..."
npm install

# Build the TypeScript project
echo ""
echo "🔨 Building TypeScript project..."
npm run build

# Check if build was successful
if [ -d "dist" ]; then
    echo "✅ Build successful!"
else
    echo "❌ Build failed. Please check for errors above."
    exit 1
fi

echo ""
echo "🎉 Setup complete!"
echo ""
echo "Next steps:"
echo "1. Set your MongoDB connection string:"
echo "   export MONGODB_URI='mongodb://localhost:27017'"
echo ""
echo "2. Test the server:"
echo "   npm test"
echo ""
echo "3. Add to Claude Desktop config:"
echo "   See README.md for configuration instructions"
echo ""
echo "📚 Example usage:"
echo "   npm run dev     # Run in development mode"
echo "   npm start       # Run production server"
echo ""

# Create a sample .env file if it doesn't exist
if [ ! -f .env ]; then
    echo "Creating .env file from template..."
    cp .env.example .env
    echo "✅ Created .env file. Please update it with your MongoDB connection details."
fi
