// Design data parser and CSS generator

export interface DesignNode {
  id: string;
  name: string;
  type: string;
  visible: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  opacity?: number;
  cornerRadius?: number;
  cornerRadii?: {
    topLeft: number;
    topRight: number;
    bottomRight: number;
    bottomLeft: number;
  };
  rotation?: number;
  fills?: Array<{
    type: string;
    color?: { hex: string; opacity: number } | null;
    gradientStops?: Array<{ color: string; position: number }>;
    imageHash?: string;
    scaleMode?: string;
  }>;
  strokes?: {
    colors: Array<{ hex: string; opacity: number }>;
    weight: number;
    align: string;
  };
  effects?: Array<{
    type: string;
    color?: string | null;
    offset?: { x: number; y: number };
    radius?: number;
    spread?: number;
    opacity?: number;
  }>;
  autoLayout?: {
    mode: string;
    spacing: number;
    counterAxisSpacing?: number;
    paddingLeft: number;
    paddingRight: number;
    paddingTop: number;
    paddingBottom: number;
    primaryAxisAlignItems?: string;
    counterAxisAlignItems?: string;
    layoutSizingHorizontal?: string;
    layoutSizingVertical?: string;
    layoutWrap?: string;
  };
  textStyle?: {
    characters: string;
    fontSize: number;
    fontName?: { family: string; style: string };
    fontWeight?: number;
    lineHeight?: { value: number; unit: string } | number;
    letterSpacing?: { value: number; unit: string } | number;
    textAlignHorizontal?: string;
    textAlignVertical?: string;
    textDecoration?: string;
    textCase?: string;
    color?: { hex: string; opacity: number };
  };
  blendMode?: string;
  clipsContent?: boolean;
  constraints?: { horizontal: string; vertical: string };
  children?: DesignNode[];
}

export interface DesignData {
  exportVersion: string;
  exportTime: string;
  generator: string;
  page?: { name: string; children: DesignNode[] };
  selection?: DesignNode[];
  component?: DesignNode;
  designTokens: {
    colors: string[];
    fontFamilies: string[];
    fontSizes: number[];
    spacings: number[];
    radii: number[];
  };
}

// Generate a brief overview of a page
export function getPageOverview(data: DesignData): object {
  const nodes = data.page?.children || data.selection || [];
  const root = data.component ? [data.component] : nodes;

  return {
    pageName: data.page?.name || 'Unnamed',
    exportTime: data.exportTime,
    topLevelFrames: root.map((node) => ({
      id: node.id,
      name: node.name,
      type: node.type,
      x: node.x,
      y: node.y,
      width: node.width,
      height: node.height,
      childCount: node.children?.length || 0,
    })),
    designTokens: data.designTokens,
    summary: {
      totalTopLevelNodes: root.length,
      totalColors: data.designTokens.colors.length,
      totalFonts: data.designTokens.fontFamilies.length,
    },
  };
}

// Find a node by ID recursively
export function findNodeById(nodes: DesignNode[], id: string): DesignNode | null {
  for (const node of nodes) {
    if (node.id === id) return node;
    if (node.children) {
      const found = findNodeById(node.children, id);
      if (found) return found;
    }
  }
  return null;
}

// Find a node by name (partial match)
export function findNodeByName(nodes: DesignNode[], name: string): DesignNode | null {
  const lowerName = name.toLowerCase();
  for (const node of nodes) {
    if (node.name.toLowerCase().includes(lowerName)) return node;
    if (node.children) {
      const found = findNodeByName(node.children, lowerName);
      if (found) return found;
    }
  }
  return null;
}

// Get all nodes (flattened list)
export function getAllNodes(data: DesignData): DesignNode[] {
  const nodes = data.page?.children || data.selection || [];
  const root = data.component ? [data.component] : nodes;
  return root;
}

// List all top-level components
export function listComponents(data: DesignData): object[] {
  const nodes = getAllNodes(data);

  function collectComponents(nodeList: DesignNode[], depth: number): object[] {
    const result: object[] = [];
    for (const node of nodeList) {
      result.push({
        id: node.id,
        name: node.name,
        type: node.type,
        width: node.width,
        height: node.height,
        depth,
        hasChildren: !!(node.children && node.children.length > 0),
        childCount: node.children?.length || 0,
      });
      if (node.children && depth < 2) {
        result.push(...collectComponents(node.children, depth + 1));
      }
    }
    return result;
  }

  return collectComponents(nodes, 0);
}

// Generate CSS from a node
export function nodeToCSS(node: DesignNode): string {
  const rules: string[] = [];

  // Size
  rules.push(`width: ${node.width}px`);
  rules.push(`height: ${node.height}px`);

  // Auto Layout → Flexbox
  if (node.autoLayout) {
    const al = node.autoLayout;
    rules.push('display: flex');
    rules.push(`flex-direction: ${al.mode === 'HORIZONTAL' ? 'row' : 'column'}`);
    if (al.spacing > 0) rules.push(`gap: ${al.spacing}px`);
    if (al.layoutWrap === 'WRAP') rules.push('flex-wrap: wrap');

    // Padding
    const pt = al.paddingTop || 0;
    const pr = al.paddingRight || 0;
    const pb = al.paddingBottom || 0;
    const pl = al.paddingLeft || 0;
    if (pt === pr && pr === pb && pb === pl && pt > 0) {
      rules.push(`padding: ${pt}px`);
    } else if (pt === pb && pl === pr && (pt > 0 || pl > 0)) {
      rules.push(`padding: ${pt}px ${pr}px`);
    } else if (pt > 0 || pr > 0 || pb > 0 || pl > 0) {
      rules.push(`padding: ${pt}px ${pr}px ${pb}px ${pl}px`);
    }

    // Alignment
    const alignMap: Record<string, string> = {
      MIN: 'flex-start',
      CENTER: 'center',
      MAX: 'flex-end',
      SPACE_BETWEEN: 'space-between',
    };
    if (al.primaryAxisAlignItems) {
      rules.push(`justify-content: ${alignMap[al.primaryAxisAlignItems] || al.primaryAxisAlignItems}`);
    }
    if (al.counterAxisAlignItems) {
      rules.push(`align-items: ${alignMap[al.counterAxisAlignItems] || al.counterAxisAlignItems}`);
    }
  }

  // Background
  if (node.fills && node.fills.length > 0) {
    const fill = node.fills[0];
    if (fill.type === 'SOLID' && fill.color) {
      if (fill.color.opacity < 1) {
        const r = parseInt(fill.color.hex.slice(1, 3), 16);
        const g = parseInt(fill.color.hex.slice(3, 5), 16);
        const b = parseInt(fill.color.hex.slice(5, 7), 16);
        rules.push(`background: rgba(${r}, ${g}, ${b}, ${fill.color.opacity})`);
      } else {
        rules.push(`background: ${fill.color.hex}`);
      }
    } else if (fill.type === 'GRADIENT_LINEAR' && fill.gradientStops) {
      const stops = fill.gradientStops
        .map((s) => `${s.color} ${Math.round(s.position * 100)}%`)
        .join(', ');
      rules.push(`background: linear-gradient(${stops})`);
    }
  }

  // Corner radius
  if (node.cornerRadii) {
    const cr = node.cornerRadii;
    rules.push(`border-radius: ${cr.topLeft}px ${cr.topRight}px ${cr.bottomRight}px ${cr.bottomLeft}px`);
  } else if (node.cornerRadius && node.cornerRadius > 0) {
    rules.push(`border-radius: ${node.cornerRadius}px`);
  }

  // Border
  if (node.strokes && node.strokes.colors.length > 0) {
    const stroke = node.strokes;
    const color = stroke.colors[0];
    rules.push(`border: ${stroke.weight}px solid ${color.hex}`);
  }

  // Shadow
  if (node.effects) {
    const shadows = node.effects
      .filter((e) => e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW')
      .map((e) => {
        const inset = e.type === 'INNER_SHADOW' ? 'inset ' : '';
        const ox = e.offset?.x || 0;
        const oy = e.offset?.y || 0;
        const blur = e.radius || 0;
        const spread = e.spread || 0;
        const color = e.color || '#000000';
        const opacity = e.opacity !== undefined ? e.opacity : 0.25;
        const r = parseInt(color.slice(1, 3), 16);
        const g = parseInt(color.slice(3, 5), 16);
        const b = parseInt(color.slice(5, 7), 16);
        return `${inset}${ox}px ${oy}px ${blur}px ${spread}px rgba(${r}, ${g}, ${b}, ${opacity})`;
      });
    if (shadows.length > 0) {
      rules.push(`box-shadow: ${shadows.join(', ')}`);
    }

    const blurs = node.effects.filter((e) => e.type === 'LAYER_BLUR');
    if (blurs.length > 0) {
      rules.push(`filter: blur(${blurs[0].radius}px)`);
    }

    const bgBlurs = node.effects.filter((e) => e.type === 'BACKGROUND_BLUR');
    if (bgBlurs.length > 0) {
      rules.push(`backdrop-filter: blur(${bgBlurs[0].radius}px)`);
    }
  }

  // Opacity
  if (node.opacity !== undefined && node.opacity < 1) {
    rules.push(`opacity: ${node.opacity}`);
  }

  // Overflow
  if (node.clipsContent) {
    rules.push('overflow: hidden');
  }

  // Rotation
  if (node.rotation) {
    rules.push(`transform: rotate(${node.rotation}deg)`);
  }

  // Text styles
  if (node.textStyle) {
    const ts = node.textStyle;
    if (ts.fontName?.family) rules.push(`font-family: "${ts.fontName.family}"`);
    if (ts.fontSize) rules.push(`font-size: ${ts.fontSize}px`);
    if (ts.fontWeight) rules.push(`font-weight: ${ts.fontWeight}`);
    if (ts.lineHeight) {
      if (typeof ts.lineHeight === 'number') {
        rules.push(`line-height: ${ts.lineHeight}px`);
      } else if (ts.lineHeight.unit === 'PIXELS') {
        rules.push(`line-height: ${ts.lineHeight.value}px`);
      } else if (ts.lineHeight.unit === 'PERCENT') {
        rules.push(`line-height: ${ts.lineHeight.value}%`);
      }
    }
    if (ts.letterSpacing) {
      if (typeof ts.letterSpacing === 'number') {
        rules.push(`letter-spacing: ${ts.letterSpacing}px`);
      } else if (ts.letterSpacing.value !== 0) {
        rules.push(`letter-spacing: ${ts.letterSpacing.value}${ts.letterSpacing.unit === 'PERCENT' ? 'em' : 'px'}`);
      }
    }
    if (ts.color) {
      rules.push(`color: ${ts.color.hex}`);
    }

    const alignMap: Record<string, string> = {
      LEFT: 'left', CENTER: 'center', RIGHT: 'right', JUSTIFIED: 'justify',
    };
    if (ts.textAlignHorizontal && alignMap[ts.textAlignHorizontal]) {
      rules.push(`text-align: ${alignMap[ts.textAlignHorizontal]}`);
    }
    if (ts.textDecoration === 'UNDERLINE') {
      rules.push('text-decoration: underline');
    } else if (ts.textDecoration === 'STRIKETHROUGH') {
      rules.push('text-decoration: line-through');
    }
  }

  return rules.join(';\n') + ';';
}

// Generate CSS for a node and its children (recursive)
export function nodeTreeToCSS(node: DesignNode, prefix: string = ''): string {
  const className = prefix
    ? `${prefix}__${node.name.replace(/[^a-zA-Z0-9_-]/g, '_')}`
    : node.name.replace(/[^a-zA-Z0-9_-]/g, '_');

  let css = `.${className} {\n`;
  css += nodeToCSS(node)
    .split('\n')
    .map((line) => `  ${line}`)
    .join('\n');
  css += '\n}\n';

  if (node.children) {
    for (const child of node.children) {
      css += '\n' + nodeTreeToCSS(child, className);
    }
  }

  return css;
}
