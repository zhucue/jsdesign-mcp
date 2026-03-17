# jsdesign-mcp

Extract design data from [JsDesign (即时设计)](https://js.design) and serve it via [MCP (Model Context Protocol)](https://modelcontextprotocol.io) for pixel-perfect code generation with AI.

## Why?

When AI generates code from design mockups, it "guesses" values like colors, spacings, and font sizes from screenshots. This leads to inaccurate results.

**jsdesign-mcp** solves this by extracting **exact design data** (colors, fonts, spacings, layout, effects) from JsDesign files and providing it to Claude via MCP. Claude then generates code based on **precise values** instead of visual estimation.

## How It Works

```
JsDesign Editor                    Local Machine                    Claude
┌──────────────┐                ┌─────────────────┐             ┌──────────┐
│  Run Plugin  │──export JSON──►│  MCP Server     │◄───MCP────►│ Generate │
│  Extract     │   or HTTP      │  (serves data)  │  (tools)   │  Code    │
│  Design Data │                └─────────────────┘             └──────────┘
└──────────────┘
```

1. Open your design file in JsDesign
2. Run the plugin → export design data as JSON (or send directly to local MCP server)
3. Claude reads the data via MCP tools and generates pixel-perfect code

## Project Structure

```
jsdesign-mcp/
├── plugin/              # JsDesign Plugin
│   ├── manifest.json    # Plugin config
│   ├── code.js          # Main logic (extract node data)
│   └── ui.html          # Plugin UI
├── mcp-server/          # MCP Server (TypeScript)
│   ├── src/
│   │   ├── index.ts     # Server entry (MCP + HTTP)
│   │   ├── tools.ts     # MCP tool definitions
│   │   └── parser.ts    # Design data parser & CSS generator
│   ├── package.json
│   └── tsconfig.json
└── examples/
    └── sample-design-data.json
```

## Quick Start

### 1. Install the JsDesign Plugin

1. Open JsDesign editor
2. Menu → Plugins → Developer Mode → Import Local Plugin
3. Select the `plugin/` folder (where `manifest.json` is located)

### 2. Set Up the MCP Server

```bash
cd mcp-server
npm install
npm run build
```

### 3. Configure Claude

Add to your Claude MCP config (`claude_desktop_config.json` or `.claude.json`):

```json
{
  "mcpServers": {
    "jsdesign": {
      "command": "node",
      "args": ["path/to/jsdesign-mcp/mcp-server/dist/index.js"]
    }
  }
}
```

### 4. Use It

1. Open your design in JsDesign
2. Run the plugin → click "Export Page" → download JSON
3. Place the JSON file in the `mcp-server/` directory as `design-data.json`
4. Ask Claude: "Help me build this page based on the design data"

**Or use direct HTTP mode:**

1. In the plugin UI, enter `http://localhost:3333` as the server URL
2. Click "Export Page" → data is sent directly to MCP server
3. Claude can immediately access the data

## MCP Tools

| Tool | Description |
|------|-------------|
| `get_page_overview` | Get page structure overview and design tokens |
| `get_design_tokens` | Get all colors, fonts, spacings, and radii |
| `get_component_detail` | Get full style details of a node (by ID or name) |
| `get_node_css` | Generate CSS code for a node and its children |
| `list_components` | List all top-level components with hierarchy |

## Example Workflow

```
You: "Help me build the Header component from the design"

Claude automatically:
1. Calls get_page_overview → understands the page structure
2. Calls get_component_detail(name="Header") → gets exact styles
3. Calls get_node_css(name="Header") → gets CSS reference
4. Generates pixel-perfect HTML + CSS code
```

## Data Format

The plugin exports JSON with this structure:

```json
{
  "exportVersion": "1.0.0",
  "page": {
    "name": "Homepage",
    "children": [
      {
        "id": "1:2",
        "name": "Header",
        "type": "FRAME",
        "width": 1440,
        "height": 72,
        "fills": [{ "type": "SOLID", "color": { "hex": "#FFFFFF" } }],
        "autoLayout": { "mode": "HORIZONTAL", "spacing": 24, ... },
        "children": [...]
      }
    ]
  },
  "designTokens": {
    "colors": ["#1A1A1A", "#4E6EF2", ...],
    "fontFamilies": ["Inter", "PingFang SC"],
    "fontSizes": [14, 16, 18, 48],
    "spacings": [8, 16, 24, 48]
  }
}
```

## Contributing

Contributions are welcome! Please feel free to submit issues and pull requests.

## License

[MIT](LICENSE)
