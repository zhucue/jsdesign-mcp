import {
  DesignData,
  DesignNode,
  getPageOverview,
  findNodeById,
  findNodeByName,
  listComponents,
  nodeToCSS,
  nodeTreeToCSS,
  getAllNodes,
} from './parser.js';

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: object;
}

export const toolDefinitions: ToolDefinition[] = [
  {
    name: 'get_page_overview',
    description:
      'Get an overview of the design page, including top-level frames, design tokens (colors, fonts, spacings), and a summary. Use this first to understand the overall page structure.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'get_design_tokens',
    description:
      'Get the extracted design tokens: all colors, font families, font sizes, spacings, and border radii used in the design. Useful for generating CSS variables or theme configs.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
  {
    name: 'get_component_detail',
    description:
      'Get the full style details of a specific component/node by its ID or name. Returns all properties including fills, strokes, effects, auto layout, text styles, and children.',
    inputSchema: {
      type: 'object',
      properties: {
        node_id: {
          type: 'string',
          description: 'The node ID to look up (e.g., "1:23")',
        },
        node_name: {
          type: 'string',
          description: 'The node name to search for (partial match supported)',
        },
      },
    },
  },
  {
    name: 'get_node_css',
    description:
      'Generate CSS code for a specific node and optionally its children. Returns ready-to-use CSS with class names derived from layer names.',
    inputSchema: {
      type: 'object',
      properties: {
        node_id: {
          type: 'string',
          description: 'The node ID to generate CSS for',
        },
        node_name: {
          type: 'string',
          description: 'The node name to search for (partial match supported)',
        },
        include_children: {
          type: 'boolean',
          description: 'Whether to include CSS for child nodes (default: true)',
        },
      },
    },
  },
  {
    name: 'list_components',
    description:
      'List all top-level components and their direct children. Useful for understanding the component hierarchy and choosing which component to inspect in detail.',
    inputSchema: {
      type: 'object',
      properties: {},
      required: [],
    },
  },
];

export function handleToolCall(
  toolName: string,
  args: Record<string, unknown>,
  designData: DesignData | null
): { content: Array<{ type: 'text'; text: string }> } {
  if (!designData) {
    return {
      content: [
        {
          type: 'text',
          text: 'No design data loaded. Please export data from the JsDesign plugin first, either by downloading the JSON file and placing it in the data directory, or by sending it directly to the MCP server.',
        },
      ],
    };
  }

  switch (toolName) {
    case 'get_page_overview': {
      const overview = getPageOverview(designData);
      return {
        content: [{ type: 'text', text: JSON.stringify(overview, null, 2) }],
      };
    }

    case 'get_design_tokens': {
      return {
        content: [
          { type: 'text', text: JSON.stringify(designData.designTokens, null, 2) },
        ],
      };
    }

    case 'get_component_detail': {
      const nodeId = args.node_id as string | undefined;
      const nodeName = args.node_name as string | undefined;
      const nodes = getAllNodes(designData);

      let node: DesignNode | null = null;
      if (nodeId) {
        node = findNodeById(nodes, nodeId);
      } else if (nodeName) {
        node = findNodeByName(nodes, nodeName);
      }

      if (!node) {
        return {
          content: [
            {
              type: 'text',
              text: `Node not found. Use list_components to see available nodes. Searched by: ${nodeId ? 'id=' + nodeId : 'name=' + nodeName}`,
            },
          ],
        };
      }

      return {
        content: [{ type: 'text', text: JSON.stringify(node, null, 2) }],
      };
    }

    case 'get_node_css': {
      const nodeId = args.node_id as string | undefined;
      const nodeName = args.node_name as string | undefined;
      const includeChildren = args.include_children !== false;
      const nodes = getAllNodes(designData);

      let node: DesignNode | null = null;
      if (nodeId) {
        node = findNodeById(nodes, nodeId);
      } else if (nodeName) {
        node = findNodeByName(nodes, nodeName);
      }

      if (!node) {
        return {
          content: [
            {
              type: 'text',
              text: `Node not found. Use list_components to see available nodes.`,
            },
          ],
        };
      }

      const css = includeChildren ? nodeTreeToCSS(node) : nodeToCSS(node);
      return {
        content: [{ type: 'text', text: css }],
      };
    }

    case 'list_components': {
      const components = listComponents(designData);
      return {
        content: [{ type: 'text', text: JSON.stringify(components, null, 2) }],
      };
    }

    default:
      return {
        content: [{ type: 'text', text: `Unknown tool: ${toolName}` }],
      };
  }
}
