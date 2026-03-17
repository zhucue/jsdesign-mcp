// JsDesign MCP Exporter - 即时设计插件主逻辑
// 运行在即时设计宿主环境中，可访问设计 API

// ============================================
// 工具函数
// ============================================

function rgbToHex(r, g, b) {
  var toHex = function (v) {
    var hex = Math.round(v * 255).toString(16);
    return hex.length === 1 ? '0' + hex : hex;
  };
  return '#' + toHex(r) + toHex(g) + toHex(b);
}

function extractColor(paint) {
  if (!paint || paint.type !== 'SOLID') return null;
  var r = paint.color.r;
  var g = paint.color.g;
  var b = paint.color.b;
  return {
    hex: rgbToHex(r, g, b),
    opacity: paint.opacity !== undefined ? paint.opacity : 1,
  };
}

// ============================================
// 样式提取函数
// ============================================

function extractFills(fills) {
  if (!fills || !Array.isArray(fills) || fills.length === 0) return [];
  return fills
    .filter(function (f) { return f.visible !== false; })
    .map(function (fill) {
      if (fill.type === 'SOLID') {
        return { type: 'SOLID', color: extractColor(fill) };
      }
      if (fill.type === 'GRADIENT_LINEAR' || fill.type === 'GRADIENT_RADIAL') {
        return {
          type: fill.type,
          gradientStops: fill.gradientStops
            ? fill.gradientStops.map(function (stop) {
                return {
                  color: rgbToHex(stop.color.r, stop.color.g, stop.color.b),
                  position: stop.position,
                };
              })
            : [],
        };
      }
      if (fill.type === 'IMAGE') {
        return { type: 'IMAGE', imageHash: fill.imageHash, scaleMode: fill.scaleMode };
      }
      return { type: fill.type };
    });
}

function extractEffects(effects) {
  if (!effects || !Array.isArray(effects) || effects.length === 0) return [];
  return effects
    .filter(function (e) { return e.visible !== false; })
    .map(function (effect) {
      if (effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW') {
        return {
          type: effect.type,
          color: effect.color
            ? rgbToHex(effect.color.r, effect.color.g, effect.color.b)
            : null,
          offset: effect.offset || { x: 0, y: 0 },
          radius: effect.radius || 0,
          spread: effect.spread || 0,
          opacity: effect.color ? (effect.color.a !== undefined ? effect.color.a : 1) : 1,
        };
      }
      if (effect.type === 'LAYER_BLUR' || effect.type === 'BACKGROUND_BLUR') {
        return { type: effect.type, radius: effect.radius || 0 };
      }
      return { type: effect.type };
    });
}

function extractStrokes(node) {
  if (!node.strokes || node.strokes.length === 0) return null;
  var visibleStrokes = node.strokes.filter(function (s) { return s.visible !== false; });
  if (visibleStrokes.length === 0) return null;
  return {
    colors: visibleStrokes.map(function (s) { return extractColor(s); }).filter(Boolean),
    weight: node.strokeWeight || 0,
    align: node.strokeAlign || 'INSIDE',
  };
}

function extractTextStyle(node) {
  if (node.type !== 'TEXT') return null;
  var style = {
    characters: node.characters || '',
    fontSize: node.fontSize,
    fontName: node.fontName,
    fontWeight: node.fontWeight,
    lineHeight: node.lineHeight,
    letterSpacing: node.letterSpacing,
    textAlignHorizontal: node.textAlignHorizontal,
    textAlignVertical: node.textAlignVertical,
    textDecoration: node.textDecoration,
    textCase: node.textCase,
  };
  if (node.fills && node.fills.length > 0) {
    var color = extractColor(node.fills[0]);
    if (color) style.color = color;
  }
  return style;
}

function extractAutoLayout(node) {
  if (!node.layoutMode || node.layoutMode === 'NONE') return null;
  return {
    mode: node.layoutMode,
    spacing: node.itemSpacing,
    counterAxisSpacing: node.counterAxisSpacing,
    paddingLeft: node.paddingLeft,
    paddingRight: node.paddingRight,
    paddingTop: node.paddingTop,
    paddingBottom: node.paddingBottom,
    primaryAxisAlignItems: node.primaryAxisAlignItems,
    counterAxisAlignItems: node.counterAxisAlignItems,
    layoutSizingHorizontal: node.layoutSizingHorizontal,
    layoutSizingVertical: node.layoutSizingVertical,
    layoutWrap: node.layoutWrap,
  };
}

// ============================================
// 节点数据提取（递归）
// ============================================

function extractNodeData(node, depth) {
  if (depth === undefined) depth = 0;
  if (depth > 20) return null;

  var data = {
    id: node.id,
    name: node.name,
    type: node.type,
    visible: node.visible !== false,
    x: Math.round(node.x * 100) / 100,
    y: Math.round(node.y * 100) / 100,
    width: Math.round(node.width * 100) / 100,
    height: Math.round(node.height * 100) / 100,
  };

  // 透明度
  if (node.opacity !== undefined && node.opacity !== 1) {
    data.opacity = node.opacity;
  }

  // 圆角
  if ('cornerRadius' in node && typeof node.cornerRadius === 'number' && node.cornerRadius > 0) {
    data.cornerRadius = node.cornerRadius;
  }
  if ('topLeftRadius' in node && node.topLeftRadius !== undefined) {
    var tl = node.topLeftRadius;
    var tr = node.topRightRadius;
    var br = node.bottomRightRadius;
    var bl = node.bottomLeftRadius;
    if (tl !== tr || tr !== br || br !== bl) {
      data.cornerRadii = { topLeft: tl, topRight: tr, bottomRight: br, bottomLeft: bl };
    }
  }

  // 旋转
  if (node.rotation && node.rotation !== 0) {
    data.rotation = node.rotation;
  }

  // 填充
  if ('fills' in node) {
    var fills = extractFills(node.fills);
    if (fills.length > 0) data.fills = fills;
  }

  // 描边
  var strokes = extractStrokes(node);
  if (strokes) data.strokes = strokes;

  // 效果
  if ('effects' in node) {
    var effects = extractEffects(node.effects);
    if (effects.length > 0) data.effects = effects;
  }

  // Auto Layout
  var autoLayout = extractAutoLayout(node);
  if (autoLayout) data.autoLayout = autoLayout;

  // 文字
  var textStyle = extractTextStyle(node);
  if (textStyle) data.textStyle = textStyle;

  // 混合模式
  if (node.blendMode && node.blendMode !== 'NORMAL') {
    data.blendMode = node.blendMode;
  }

  // 裁剪
  if (node.clipsContent) {
    data.clipsContent = true;
  }

  // 约束
  if (node.constraints) {
    data.constraints = node.constraints;
  }

  // 子节点
  if ('children' in node && node.children && node.children.length > 0) {
    data.children = node.children
      .filter(function (child) { return child.visible !== false; })
      .map(function (child) { return extractNodeData(child, depth + 1); })
      .filter(Boolean);
  }

  return data;
}

// ============================================
// Design Tokens 提取
// ============================================

function extractDesignTokens(nodes) {
  var colors = {};
  var fontFamilies = {};
  var fontSizes = {};
  var spacings = {};
  var radii = {};

  function walk(node) {
    if (node.fills && Array.isArray(node.fills)) {
      node.fills.forEach(function (fill) {
        if (fill.type === 'SOLID' && fill.color && fill.visible !== false) {
          var hex = rgbToHex(fill.color.r, fill.color.g, fill.color.b);
          colors[hex] = true;
        }
      });
    }

    if (node.type === 'TEXT') {
      if (node.fontName && node.fontName.family) {
        fontFamilies[node.fontName.family] = true;
      }
      if (node.fontSize) {
        fontSizes[node.fontSize] = true;
      }
    }

    if (typeof node.cornerRadius === 'number' && node.cornerRadius > 0) {
      radii[node.cornerRadius] = true;
    }

    if (node.itemSpacing !== undefined && node.itemSpacing > 0) spacings[node.itemSpacing] = true;
    if (node.paddingLeft > 0) spacings[node.paddingLeft] = true;
    if (node.paddingTop > 0) spacings[node.paddingTop] = true;
    if (node.paddingRight > 0) spacings[node.paddingRight] = true;
    if (node.paddingBottom > 0) spacings[node.paddingBottom] = true;

    if ('children' in node && node.children) {
      node.children.forEach(walk);
    }
  }

  nodes.forEach(walk);

  return {
    colors: Object.keys(colors).sort(),
    fontFamilies: Object.keys(fontFamilies).sort(),
    fontSizes: Object.keys(fontSizes).map(Number).sort(function (a, b) { return a - b; }),
    spacings: Object.keys(spacings).map(Number).sort(function (a, b) { return a - b; }),
    radii: Object.keys(radii).map(Number).sort(function (a, b) { return a - b; }),
  };
}

// ============================================
// 主逻辑
// ============================================

jsDesign.showUI(__html__, { width: 480, height: 560 });

jsDesign.ui.onmessage = function (msg) {
  if (msg.type === 'export-page') {
    var page = jsDesign.currentPage;
    var nodes = page.children;
    var pageData = {
      exportVersion: '1.0.0',
      exportTime: new Date().toISOString(),
      generator: 'jsdesign-mcp-exporter',
      page: {
        name: page.name,
        children: nodes
          .map(function (node) { return extractNodeData(node, 0); })
          .filter(Boolean),
      },
      designTokens: extractDesignTokens(nodes),
    };
    jsDesign.ui.postMessage({ type: 'page-data', data: pageData });
  }

  if (msg.type === 'export-selection') {
    var selection = jsDesign.currentPage.selection;
    if (!selection || selection.length === 0) {
      jsDesign.ui.postMessage({ type: 'error', message: '请先选中要导出的元素' });
      return;
    }
    var selectionData = {
      exportVersion: '1.0.0',
      exportTime: new Date().toISOString(),
      generator: 'jsdesign-mcp-exporter',
      selection: selection
        .map(function (node) { return extractNodeData(node, 0); })
        .filter(Boolean),
      designTokens: extractDesignTokens(selection),
    };
    jsDesign.ui.postMessage({ type: 'selection-data', data: selectionData });
  }

  if (msg.type === 'export-component') {
    var selection = jsDesign.currentPage.selection;
    if (!selection || selection.length === 0) {
      jsDesign.ui.postMessage({ type: 'error', message: '请先选中要导出的组件' });
      return;
    }
    var node = selection[0];
    var componentData = {
      exportVersion: '1.0.0',
      exportTime: new Date().toISOString(),
      generator: 'jsdesign-mcp-exporter',
      component: extractNodeData(node, 0),
      designTokens: extractDesignTokens([node]),
    };
    jsDesign.ui.postMessage({ type: 'component-data', data: componentData });
  }

  if (msg.type === 'cancel') {
    jsDesign.closePlugin();
  }
};
