import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';
import express from 'express';
import cors from 'cors';
import * as fs from 'fs';
import * as path from 'path';
import { DesignData } from './parser.js';
import { toolDefinitions, handleToolCall } from './tools.js';

// ============================================
// State
// ============================================

let designData: DesignData | null = null;

function loadDesignDataFromFile(): void {
  // Try to load from common locations
  const searchPaths = [
    path.join(process.cwd(), 'design-data.json'),
    path.join(process.cwd(), 'data', 'design-data.json'),
    path.join(__dirname, '..', 'design-data.json'),
    path.join(__dirname, '..', 'data', 'design-data.json'),
  ];

  for (const filePath of searchPaths) {
    if (fs.existsSync(filePath)) {
      try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        designData = JSON.parse(raw);
        console.error(`[jsdesign-mcp] Loaded design data from: ${filePath}`);
        return;
      } catch (err) {
        console.error(`[jsdesign-mcp] Failed to parse ${filePath}:`, err);
      }
    }
  }

  console.error('[jsdesign-mcp] No design data file found. Waiting for data via HTTP or file.');
}

// ============================================
// HTTP Server (receives data from plugin)
// ============================================

function startHttpServer(port: number): void {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  app.post('/api/design-data', (req, res) => {
    try {
      designData = req.body as DesignData;
      // Also save to file for persistence
      const savePath = path.join(process.cwd(), 'design-data.json');
      fs.writeFileSync(savePath, JSON.stringify(designData, null, 2));
      console.error(`[jsdesign-mcp] Received and saved design data (${JSON.stringify(designData).length} bytes)`);
      res.json({ success: true, message: 'Design data received' });
    } catch (err) {
      console.error('[jsdesign-mcp] Error receiving design data:', err);
      res.status(500).json({ success: false, message: 'Failed to process design data' });
    }
  });

  app.get('/api/status', (_req, res) => {
    res.json({
      hasData: designData !== null,
      exportTime: designData?.exportTime || null,
      pageName: designData?.page?.name || null,
    });
  });

  app.listen(port, () => {
    console.error(`[jsdesign-mcp] HTTP server listening on http://localhost:${port}`);
    console.error(`[jsdesign-mcp] Plugin can send data to: http://localhost:${port}/api/design-data`);
  });
}

// ============================================
// MCP Server
// ============================================

function createMCPServer(): Server {
  const server = new Server(
    {
      name: 'jsdesign-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // List tools
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return { tools: toolDefinitions };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    // Reload from file before each call (in case file was updated)
    if (!designData) {
      loadDesignDataFromFile();
    }

    return handleToolCall(name, (args || {}) as Record<string, unknown>, designData);
  });

  return server;
}

// ============================================
// Main
// ============================================

async function main(): Promise<void> {
  const httpPort = parseInt(process.env.HTTP_PORT || '3333', 10);

  // Load existing data file if available
  loadDesignDataFromFile();

  // Start HTTP server for receiving plugin data
  startHttpServer(httpPort);

  // Start MCP server on stdio
  const server = createMCPServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);

  console.error('[jsdesign-mcp] MCP server started on stdio');
}

main().catch((err) => {
  console.error('[jsdesign-mcp] Fatal error:', err);
  process.exit(1);
});
