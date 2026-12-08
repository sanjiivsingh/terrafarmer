import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  Panel,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Hand, MousePointer2, Trash2 } from 'lucide-react';
import { AzureNode, type AzureNodeData } from './AzureNode';
import type { CatalogComponent, IrDesign, IrRelationship, ValidationIssue } from '../types/v2';

const nodeTypes = {
  azureNode: AzureNode,
};

interface InfrastructureCanvasProps {
  design: IrDesign;
  catalog: CatalogComponent[];
  activeEnv: string;
  dark?: boolean;
  selectedComponentId: string | null;
  validationErrors: ValidationIssue[];
  onSelectComponent: (id: string | null) => void;
  onChangeDesign: (nextDesign: IrDesign, recordHistory?: boolean) => void;
  onDropCatalogItem: (catalogId: string, position: { x: number; y: number }) => void;
}

const CanvasInner: React.FC<InfrastructureCanvasProps> = ({
  design,
  catalog,
  activeEnv,
  dark = false,
  selectedComponentId,
  validationErrors,
  onSelectComponent,
  onChangeDesign,
  onDropCatalogItem,
}) => {
  const { screenToFlowPosition, fitView } = useReactFlow();
  const [interactionMode, setInteractionMode] = useState<'pan' | 'select'>('pan');
  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);

  const errorByComponent = useMemo(() => {
    const map = new Map<string, string>();
    for (const err of validationErrors) {
      if (err.componentId && !map.has(err.componentId)) {
        map.set(err.componentId, err.message);
      }
    }
    return map;
  }, [validationErrors]);

  const handleDeleteById = useCallback(
    (compId: string) => {
      onChangeDesign(
        {
          ...design,
          components: design.components.filter((c) => c.id !== compId),
          relationships: design.relationships.filter((r) => r.source !== compId && r.target !== compId),
        },
        true
      );
      if (selectedComponentId === compId) onSelectComponent(null);
    },
    [design, onChangeDesign, selectedComponentId, onSelectComponent]
  );

  const computedNodes: Node<AzureNodeData>[] = useMemo(() => {
    const envOverrides = design.environments?.[activeEnv]?.overrides || {};
    return (design.components || []).map((comp) => {
      const cat = catalogMap.get(comp.catalogId);
      const errMsg = errorByComponent.get(comp.id);
      const overrideKeys = Object.keys(envOverrides[comp.id] || {});
      const props = { ...(comp.properties || {}), ...(envOverrides[comp.id] || {}) } as Record<string, unknown>;

      const bundleBadges: string[] = [];
      if (comp.catalogId === 'azure.linux-vm') {
        bundleBadges.push('+NIC');
        if (props.attach_public_ip) bundleBadges.push('+Public IP');
        if (props.enable_system_identity !== false) bundleBadges.push('+Identity');
        if (props.install_vm_extension) bundleBadges.push('+Extension');
      } else if (comp.catalogId === 'azure.postgresql-flexible') {
        if (props.public_network_access_enabled) {
          bundleBadges.push('Public + Firewall');
        } else {
          bundleBadges.push('Private DNS + VNet Link');
        }
      } else if (comp.catalogId === 'azure.sql-database' || comp.catalogId === 'azure.key-vault' || comp.catalogId === 'azure.storage-account') {
        if (props.create_private_endpoint) bundleBadges.push('+Private Endpoint');
      }

      const subtitle =
        (Array.isArray(props.address_space) && props.address_space[0]) ||
        (Array.isArray(props.address_prefixes) && props.address_prefixes[0]) ||
        (props.size as string) ||
        (props.sku_name as string) ||
        (props.location as string) ||
        comp.name;

      return {
        id: comp.id,
        type: 'azureNode',
        position: comp.position || { x: 100, y: 100 },
        selected: comp.id === selectedComponentId,
        data: {
          componentId: comp.id,
          catalogId: comp.catalogId,
          displayName: cat?.displayName || comp.catalogId,
          name: comp.name,
          resourceName: String(props.name || props.server_name || comp.name),
          subtitle: String(subtitle),
          bundleBadges,
          hasError: Boolean(errMsg),
          errorMsg: errMsg,
          envOverrideCount: overrideKeys.length,
          onDeleteNode: handleDeleteById,
        },
      };
    });
  }, [design, catalogMap, activeEnv, selectedComponentId, errorByComponent, handleDeleteById]);

  const computedEdges: Edge[] = useMemo(() => {
    return (design.relationships || []).map((rel) => ({
      id: rel.id,
      source: rel.source,
      target: rel.target,
      label: rel.type,
      animated: rel.type === 'network' || rel.type === 'peering',
      style: { stroke: 'var(--accent)', strokeWidth: 1.75 },
      labelStyle: { fontSize: 10, fill: dark ? '#a1a1aa' : '#52525b', fontFamily: 'JetBrains Mono, monospace' },
    }));
  }, [design.relationships, dark]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<AzureNodeData>>(computedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(computedEdges);

  useEffect(() => {
    setNodes(computedNodes);
  }, [computedNodes, setNodes]);

  useEffect(() => {
    setEdges(computedEdges);
  }, [computedEdges, setEdges]);

  const selectedCount = useMemo(
    () => nodes.filter((n) => n.selected).length + edges.filter((e) => e.selected).length,
    [nodes, edges]
  );

  const handleDeleteSelected = useCallback(() => {
    const selectedNodeIds = new Set(nodes.filter((n) => n.selected).map((n) => n.id));
    const selectedEdgeIds = new Set(edges.filter((e) => e.selected).map((e) => e.id));
    if (selectedNodeIds.size === 0 && selectedEdgeIds.size === 0) return;

    onChangeDesign(
      {
        ...design,
        components: design.components.filter((c) => !selectedNodeIds.has(c.id)),
        relationships: design.relationships.filter(
          (r) => !selectedEdgeIds.has(r.id) && !selectedNodeIds.has(r.source) && !selectedNodeIds.has(r.target)
        ),
      },
      true
    );
    onSelectComponent(null);
  }, [nodes, edges, design, onChangeDesign, onSelectComponent]);

  const onNodeDragStop = useCallback(
    (_event: unknown, draggedNode: Node<AzureNodeData>) => {
      onChangeDesign(
        {
          ...design,
          components: design.components.map((c) =>
            c.id === draggedNode.id ? { ...c, position: draggedNode.position } : c
          ),
        },
        true
      );
    },
    [design, onChangeDesign]
  );

  const onNodesDelete = useCallback(
    (deleted: Node<AzureNodeData>[]) => {
      const deletedIds = new Set(deleted.map((n) => n.id));
      onChangeDesign(
        {
          ...design,
          components: design.components.filter((c) => !deletedIds.has(c.id)),
          relationships: design.relationships.filter(
            (r) => !deletedIds.has(r.source) && !deletedIds.has(r.target)
          ),
        },
        true
      );
    },
    [design, onChangeDesign]
  );

  const onEdgesDelete = useCallback(
    (deleted: Edge[]) => {
      const deletedIds = new Set(deleted.map((e) => e.id));
      onChangeDesign(
        {
          ...design,
          relationships: design.relationships.filter((r) => !deletedIds.has(r.id)),
        },
        true
      );
    },
    [design, onChangeDesign]
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target || connection.source === connection.target) return;
      const srcComp = design.components.find((c) => c.id === connection.source);
      const tgtComp = design.components.find((c) => c.id === connection.target);

      let relType: IrRelationship['type'] = 'reference';
      if (srcComp?.catalogId === 'azure.resource-group' || srcComp?.catalogId === 'azure.virtual-network') {
        relType = 'containment';
      } else if (srcComp?.catalogId === 'azure.network-security-group') {
        relType = 'security';
      } else if (srcComp?.catalogId === 'azure.subnet') {
        relType = 'network';
      } else if (srcComp?.catalogId === 'azure.virtual-network' && tgtComp?.catalogId === 'azure.virtual-network') {
        relType = 'peering';
      }

      const newRel: IrRelationship = {
        id: `rel-${Date.now()}`,
        source: connection.source,
        target: connection.target,
        type: relType,
      };
      onChangeDesign(
        {
          ...design,
          relationships: [...design.relationships, newRel],
        },
        true
      );
    },
    [design, onChangeDesign]
  );

  const onEdgeClick = useCallback(
    (_event: React.MouseEvent, clickedEdge: Edge) => {
      const cycle: IrRelationship['type'][] = [
        'containment',
        'reference',
        'network',
        'security',
        'peering',
        'depends_on',
      ];
      onChangeDesign(
        {
          ...design,
          relationships: design.relationships.map((r) => {
            if (r.id !== clickedEdge.id) return r;
            const nextIdx = (cycle.indexOf(r.type) + 1) % cycle.length;
            return { ...r, type: cycle[nextIdx] };
          }),
        },
        true
      );
    },
    [design, onChangeDesign]
  );

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      const catalogId = e.dataTransfer.getData('application/terraps-catalog');
      if (!catalogId) return;
      const position = screenToFlowPosition({ x: e.clientX, y: e.clientY });
      onDropCatalogItem(catalogId, position);
    },
    [screenToFlowPosition, onDropCatalogItem]
  );

  return (
    <div
      className={`w-full h-[70vh] min-h-[520px] rounded-2xl border overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)] ${
        dark ? 'border-zinc-800 bg-zinc-950' : 'border-zinc-200/90 bg-[#f8fafc]'
      }`}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        style={{ backgroundColor: dark ? '#09090b' : '#f8fafc' }}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onNodesDelete={onNodesDelete}
        onEdgesDelete={onEdgesDelete}
        onConnect={onConnect}
        onEdgeClick={onEdgeClick}
        onNodeClick={(_e, node) => onSelectComponent(node.id)}
        onPaneClick={() => onSelectComponent(null)}
        onDragOver={onDragOver}
        onDrop={onDrop}
        selectionOnDrag={interactionMode === 'select'}
        selectionMode={SelectionMode.Partial}
        panOnDrag={interactionMode === 'pan' ? true : [1, 2]}
        panOnScroll
        fitView
        deleteKeyCode={['Backspace', 'Delete']}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1.2}
          color={dark ? '#27272a' : '#cbd5e1'}
        />
        <Controls />
        <MiniMap
          nodeStrokeWidth={2}
          maskColor={dark ? 'rgba(9,9,11,0.7)' : 'rgba(241,245,249,0.75)'}
          className="!bg-white dark:!bg-zinc-900 !border !border-zinc-200 dark:!border-zinc-800 !rounded-xl !shadow-sm"
        />

        {/* Floating Canvas Interaction Mode + Auto-Layout + Delete Selected */}
        <Panel position="top-left" className="flex items-center gap-1.5 bg-white/95 dark:bg-zinc-900/95 border border-zinc-200 dark:border-zinc-800 rounded-xl p-1 shadow-sm backdrop-blur-sm">
          <button
            type="button"
            onClick={() => setInteractionMode('pan')}
            title="Drag canvas left/right/up/down to scroll & pan"
            aria-label="Pan Mode"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
              interactionMode === 'pan' ? 'btn-accent' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <Hand className="w-3.5 h-3.5" /> Pan
          </button>
          <button
            type="button"
            onClick={() => setInteractionMode('select')}
            title="Click & Drag to Box-Select"
            aria-label="Box Select Mode"
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
              interactionMode === 'select' ? 'btn-accent' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
            }`}
          >
            <MousePointer2 className="w-3.5 h-3.5" /> Select
          </button>
          <button
            type="button"
            onClick={() => {
              // Arrange nodes cleanly in a vertical hierarchy
              const cols = 2;
              const nextComps = design.components.map((c, idx) => ({
                ...c,
                position: {
                  x: 80 + (idx % cols) * 290,
                  y: 60 + Math.floor(idx / cols) * 165,
                },
              }));
              onChangeDesign({ ...design, components: nextComps }, true);
              setTimeout(() => fitView({ padding: 0.2 }), 50);
            }}
            title="Arrange diagram vertically"
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            ↓ Vertical
          </button>
          <button
            type="button"
            onClick={() => {
              // Arrange nodes cleanly horizontally
              const rows = 2;
              const nextComps = design.components.map((c, idx) => ({
                ...c,
                position: {
                  x: 60 + Math.floor(idx / rows) * 280,
                  y: 70 + (idx % rows) * 165,
                },
              }));
              onChangeDesign({ ...design, components: nextComps }, true);
              setTimeout(() => fitView({ padding: 0.2 }), 50);
            }}
            title="Arrange diagram horizontally"
            className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
          >
            → Horizontal
          </button>

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={handleDeleteSelected}
              title="Delete selected items"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 hover:bg-rose-100 cursor-pointer ml-1"
            >
              <Trash2 className="w-3.5 h-3.5" /> Delete ({selectedCount})
            </button>
          )}
        </Panel>
      </ReactFlow>
    </div>
  );
};

export const InfrastructureCanvas: React.FC<InfrastructureCanvasProps> = (props) => (
  <ReactFlowProvider>
    <CanvasInner {...props} />
  </ReactFlowProvider>
);
