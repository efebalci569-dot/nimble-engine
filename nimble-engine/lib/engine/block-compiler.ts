interface CompiledBlock {
  id: string;
  type: string;
  label: string;
  config: Record<string, unknown>;
}

interface CompiledEdge {
  source: string;
  target: string;
  sourceHandle: string;
  targetHandle: string;
}

export function compileBlockGraph(): string {
  if (typeof window === 'undefined') return '';

  try {
    const flowContainer = document.querySelector('.react-flow');
    if (!flowContainer) return '';

    const nodesData = extractNodesFromDOM();
    const edgesData = extractEdgesFromDOM();

    if (nodesData.length === 0) return '';

    return generateCode(nodesData, edgesData);
  } catch {
    return '';
  }
}

function extractNodesFromDOM(): CompiledBlock[] {
  const nodes: CompiledBlock[] = [];
  const nodeElements = document.querySelectorAll('.react-flow__node');

  nodeElements.forEach(el => {
    const id = el.getAttribute('data-id') || '';
    const headerEl = el.querySelector('[class*="rounded-t-lg"]') as HTMLElement;
    const label = headerEl?.textContent || '';
    let blockType = 'action';

    const bgEl = el.querySelector('.rounded-lg.border') as HTMLElement;
    if (bgEl) {
      const borderColor = bgEl.style.borderColor;
      if (borderColor.includes('124, 58, 237') || borderColor.includes('#7c3aed')) blockType = 'event';
      else if (borderColor.includes('59, 130, 246') || borderColor.includes('#3b82f6')) blockType = 'action';
      else if (borderColor.includes('34, 197, 94') || borderColor.includes('#22c55e')) blockType = 'condition';
      else if (borderColor.includes('245, 158, 11') || borderColor.includes('#f59e0b')) blockType = 'variable';
      else if (borderColor.includes('239, 68, 68') || borderColor.includes('#ef4444')) blockType = 'math';
    }

    nodes.push({ id, type: blockType, label, config: {} });
  });

  return nodes;
}

function extractEdgesFromDOM(): CompiledEdge[] {
  const edges: CompiledEdge[] = [];
  const edgeElements = document.querySelectorAll('.react-flow__edge');

  edgeElements.forEach(el => {
    const source = el.getAttribute('data-source') || '';
    const target = el.getAttribute('data-target') || '';
    const sourceHandle = el.getAttribute('data-sourcehandle') || 'output-0';
    const targetHandle = el.getAttribute('data-targethandle') || 'input-0';
    if (source && target) {
      edges.push({ source, target, sourceHandle, targetHandle });
    }
  });

  return edges;
}

function generateCode(nodes: CompiledBlock[], edges: CompiledEdge[]): string {
  const lines: string[] = [];
  const eventNodes = nodes.filter(n => n.type === 'event');
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  const getOutgoingNodes = (nodeId: string): CompiledBlock[] => {
    return edges
      .filter(e => e.source === nodeId)
      .map(e => nodeMap.get(e.target))
      .filter(Boolean) as CompiledBlock[];
  };

  const compileAction = (node: CompiledBlock, depth: number): string => {
    const indent = '  '.repeat(depth);
    switch (node.label) {
      case 'Hareket Ettir':
        return `${indent}Nimble.move(this, 200 * dt, 0);`;
      case 'Döndür':
        return `${indent}Nimble.setRotation(this, Nimble.getPosition(this).rotation + 90 * dt);`;
      case 'Ölçekle':
        return `${indent}Nimble.setScale(this, 2, 2);`;
      case 'Sil':
        return `${indent}Nimble.destroy(this);`;
      case 'Sahne Değiştir':
        return `${indent}// Sahne değiştirme yakında`;
      default:
        return `${indent}// ${node.label}`;
    }
  };

  const compileCondition = (node: CompiledBlock, depth: number, body: string): string => {
    const indent = '  '.repeat(depth);
    switch (node.label) {
      case 'Eşit mi?':
        return `${indent}if (a === b) {\n${body}\n${indent}}`;
      case 'Büyük mü?':
        return `${indent}if (a > b) {\n${body}\n${indent}}`;
      case 'Aktif mi?':
        return `${indent}if (this && this.active) {\n${body}\n${indent}}`;
      default:
        return `${indent}// ${node.label}\n${body}`;
    }
  };

  const compileChain = (nodeId: string, depth: number): string[] => {
    const node = nodeMap.get(nodeId);
    if (!node) return [];
    const result: string[] = [];
    const outgoing = getOutgoingNodes(nodeId);

    if (node.type === 'action') {
      result.push(compileAction(node, depth));
    } else if (node.type === 'condition' && outgoing.length > 0) {
      const bodyLines = outgoing.flatMap(child => compileChain(child.id, depth + 1));
      result.push(compileCondition(node, depth, bodyLines.join('\n')));
    } else if (node.type === 'math') {
      if (node.label === 'Toplama') result.push(`${'  '.repeat(depth)}// a + b`);
      else if (node.label === 'Çıkarma') result.push(`${'  '.repeat(depth)}// a - b`);
      else if (node.label === 'Çarpma') result.push(`${'  '.repeat(depth)}// a * b`);
    }

    for (const child of outgoing) {
      if (child.type !== 'condition') {
        result.push(...compileChain(child.id, depth));
      }
    }

    return result;
  };

  for (const eventNode of eventNodes) {
    const outgoing = getOutgoingNodes(eventNode.id);
    const bodyLines = outgoing.flatMap(child => compileChain(child.id, 1));
    const body = bodyLines.join('\n');

    switch (eventNode.label) {
      case 'Oyun Başladığında':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnStart === 'function') {`);
        lines.push(`  OnStart(() => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      case 'Her Karedе':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnUpdate === 'function') {`);
        lines.push(`  OnUpdate((dt) => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      case 'Tıklama':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnClick === 'function') {`);
        lines.push(`  OnClick(() => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      case 'Tuş Basıldı':
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(`if (typeof OnKeyDown === 'function') {`);
        lines.push(`  OnKeyDown((key) => {`);
        lines.push(body || '    // Aksiyon ekleyin');
        lines.push(`  });`);
        lines.push(`}`);
        break;
      default:
        lines.push(`// --- Blok: ${eventNode.label} ---`);
        lines.push(body || '// Tanımsız olay');
    }
    lines.push('');
  }

  return lines.join('\n');
}

// ══════════════════════════════════════════════════════════════
//  Nimble 0.2 — Veri tabanlı blok derleyici
//  DOM'a bağlı değildir; kaydedilmiş .nimble grafiğinden (nodes/edges) doğrudan
//  nesneye bağlanabilen bir script üretir (This = bağlı nesne).
// ══════════════════════════════════════════════════════════════

interface BlockNodeData {
  label?: string;
  category?: string;
  config?: Record<string, string>;
}
interface BlockGraphNode { id: string; data?: BlockNodeData; }
interface BlockGraphEdge { source: string; target: string; sourceHandle?: string | null; targetHandle?: string | null; }

function lit(v: string | undefined, fallback: string): string {
  const s = (v ?? '').trim();
  if (s === '') return fallback;
  if (!isNaN(Number(s))) return s;
  if (s === 'true' || s === 'false') return s;
  return JSON.stringify(s);
}

function ident(v: string | undefined): string {
  const s = (v || 'degisken').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ı/g, 'i').replace(/[^\w$]/g, '_');
  return /^[A-Za-z_$]/.test(s) ? s : '_' + s;
}

export function compileBlockData(graph: { nodes?: BlockGraphNode[]; edges?: BlockGraphEdge[] }): string {
  const nodes = graph.nodes || [];
  const edges = graph.edges || [];
  const byId = new Map(nodes.map(n => [n.id, n]));
  const vars = new Set<string>();
  const out = (id: string, handle?: string) => edges
    .filter(e => e.source === id && (handle === undefined || (e.sourceHandle || 'output-0') === handle))
    .map(e => byId.get(e.target))
    .filter(Boolean) as BlockGraphNode[];

  const visit = (node: BlockGraphNode, depth: number, seen: Set<string>): string[] => {
    if (seen.has(node.id)) return [];
    seen.add(node.id);
    const d = node.data || {};
    const c = d.config || {};
    const pad = '  '.repeat(depth);
    const lines: string[] = [];
    const next = () => out(node.id).flatMap(n => visit(n, depth, seen));
    switch (d.label) {
      case 'Hareket Ettir': lines.push(`${pad}Nimble.move(This, ${lit(c.x, '100')} * dt, ${lit(c.y, '0')} * dt);`); break;
      case 'Döndür': lines.push(`${pad}Nimble.setRotation(This, Nimble.getRotation(This) + ${lit(c.derece, '90')} * dt);`); break;
      case 'Ölçekle': lines.push(`${pad}Nimble.setScale(This, ${lit(c.x, '1')}, ${lit(c.y, '1')});`); break;
      case 'Renk Değiştir': lines.push(`${pad}Nimble.setColor(This, ${lit(c.renk, '"#ff0000"')});`); break;
      case 'Sil': lines.push(`${pad}Nimble.destroy(This);`); break;
      case 'Yazdır': lines.push(`${pad}Nimble.log(${lit(c.metin, '"Merhaba"')});`); break;
      case 'Aktif/Pasif': lines.push(`${pad}Nimble.setActive(This, ${c.durum === 'false' ? 'false' : 'true'});`); break;
      case 'Ses Çal': lines.push(`${pad}Nimble.playSound(${lit(c.ses, '"coin"')});`); break;
      case 'Parçacık': lines.push(`${pad}Nimble.emit(This, ${lit(c.efekt, '"sparkle"')});`); break;
      case 'Kamera Sars': lines.push(`${pad}Nimble.shake(${lit(c.güç, '4')}, ${lit(c.süre, '0.3')});`); break;
      case 'Zıpla': lines.push(`${pad}if (Nimble.isGrounded(This)) Nimble.setVelocity(This, Nimble.getVelocity(This).x, -${lit(c.güç, '320')});`); break;
      case 'Sahne Değiştir': lines.push(`${pad}Nimble.loadScene(${lit(c.sahne, '"Sahne 1"')});`); break;
      case 'Değişken Yaz': { const v = ident(c.isim); vars.add(v); lines.push(`${pad}${v} = ${lit(c.değer, '0')};`); break; }
      case 'Değişken Artır': { const v = ident(c.isim); vars.add(v); lines.push(`${pad}${v} += ${lit(c.miktar, '1')};`); break; }
      case 'Bekle': {
        const rest = next();
        lines.push(`${pad}Nimble.after(${lit(c.süre, '1')}, () => {`, ...rest.map(l => '  ' + l), `${pad}});`);
        return lines;
      }
      case 'Eğer': case 'Dal': {
        const cond = lit(c.koşul, 'true');
        const t = out(node.id, d.label === 'Eğer' ? 'output-1' : 'output-0').flatMap(n => visit(n, depth + 1, seen));
        const f = out(node.id, d.label === 'Eğer' ? 'output-2' : 'output-1').flatMap(n => visit(n, depth + 1, seen));
        lines.push(`${pad}if (${cond}) {`, ...t, `${pad}} else {`, ...f, `${pad}}`);
        if (d.label === 'Eğer') lines.push(...out(node.id, 'output-0').flatMap(n => visit(n, depth, seen)));
        return lines;
      }
      default:
        if (d.category !== 'event') lines.push(`${pad}// ${d.label ?? 'blok'}`);
    }
    lines.push(...next());
    return lines;
  };

  const hooks: Record<string, string[]> = { start: [], update: [], onKeyDown: [], onClick: [], onCollision: [] };
  const timers: string[] = [];
  for (const n of nodes) {
    const d = n.data || {};
    if (d.category !== 'event') continue;
    const body = out(n.id).flatMap(t => visit(t, 2, new Set()));
    switch (d.label) {
      case 'Oyun Başladığında': hooks.start.push(...body); break;
      case 'Her Kare': hooks.update.push(...body); break;
      case 'Tıklama': hooks.onClick.push(...body); break;
      case 'Çarpışma': hooks.onCollision.push(...body); break;
      case 'Tuş Basıldı': {
        const key = (d.config?.tuş || 'space').toLowerCase();
        hooks.onKeyDown.push(`    if (key === ${JSON.stringify(key)}) {`, ...body.map(l => '  ' + l), '    }');
        break;
      }
      case 'Zamanlayıcı':
        timers.push(`    Nimble.every(${lit(d.config?.süre, '1')}, () => {`, ...body.map(l => '  ' + l), '    });');
        break;
    }
  }
  const lines: string[] = ['// Otomatik üretildi — Nimble blok derleyici', ...[...vars].map(v => `var ${v} = 0;`)];
  const sig: Record<string, string> = { start: '', update: 'dt', onKeyDown: 'key', onClick: '', onCollision: 'other' };
  for (const [hook, body] of Object.entries(hooks)) {
    const extra = hook === 'start' ? timers : [];
    if (!body.length && !extra.length) continue;
    lines.push(`function ${hook}(${sig[hook]}) {`, `  const dt = Nimble.getDelta();`.replace(hook === 'update' ? /.*/ : /^$/, hook === 'update' ? '' : '  const dt = Nimble.getDelta();'), ...body, ...extra, '}');
  }
  return lines.filter(l => l !== '').join('\n');
}
