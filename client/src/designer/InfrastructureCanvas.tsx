import React, { useCallback, useEffect, useMemo } from 'react';
import {
  Background,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { AzureNode, type AzureNodeData } from './AzureNode';
import type { CatalogComponent, IrDesign, IrRelationship, ValidationIssue } from '../types/v2';

const nodeTypes = {
  azureNode: AzureNode,
};

interface InfrastructureCanvasProps {
  design: IrDesign;
  catalog: CatalogComponent[];
  activeEnv: string;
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
  selectedComponentId,
  validationErrors,
  onSelectComponent,
  onChangeDesign,
  onDropCatalogItem,
}) => {
  const { screenToFlowPosition } = useReactFlow();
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

  const computedNodes: Node<AzureNodeData>[] = useMemo(() => {
    const envOverrides = design.environments?.[activeEnv]?.overrides || {};
    return (design.components || []).map((comp) => {
      const cat = catalogMap.get(comp.catalogId);
      const errMsg = errorByComponent.get(comp.id);
      const overrideKeys = Object.keys(envOverrides[comp.id] || {});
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
          moduleId: cat?.moduleId || 'custom',
          hasError: Boolean(errMsg),
          errorMsg: errMsg,
          envOverrideCount: overrideKeys.length,
        },
      };
    });
  }, [design, catalogMap, activeEnv, selectedComponentId, errorByComponent]);

  const computedEdges: Edge[] = useMemo(() => {
    return (design.relationships || []).map((rel) => ({
      id: rel.id,
      source: rel.source,
      target: rel.target,
      label: rel.type,
      animated: rel.type === 'network' || rel.type === 'peering',
      style: { stroke: 'var(--accent)', strokeWidth: 1.75 },
      labelStyle: { fontSize: 10, fill: '#71717a', fontFamily: 'monospace' },
    }));
  }, [design.relationships]);

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<AzureNodeData>>(computedNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(computedEdges);

  useEffect(() => {
    setNodes(computedNodes);
  }, [computedNodes, setNodes]);

  useEffect(() => {
    setEdges(computedEdges);
  }, [computedEdges, setEdges]);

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
    <div className="w-full h-[70vh] min-h-[520px] rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeDragStop={onNodeDragStop}
        onNodesDelete={onNodesDelete}
        onEdgesDelete={onEdgesDelete}
        onConnect={onConnect}
        onNodeClick={(_e, node) => onSelectComponent(node.id)}
        onPaneClick={() => onSelectComponent(null)}
        onDragOver={onDragOver}
        onDrop={onDrop}
        fitView
        deleteKeyCode={['Backspace', 'Delete']}
      >
        <Background gap={18} size={1} />
        <Controls />
        <MiniMap
          nodeStrokeWidth={2}
          className="!bg-white dark:!bg-zinc-900 !border !border-zinc-200 dark:!border-zinc-800 !rounded-xl"
        />
      </ReactFlow>
    </div>
  );
};

export const InfrastructureCanvas: React.FC<InfrastructureCanvasProps> = (props) => (
  <ReactFlowProvider>
    <CanvasInner {...props} />
  </ReactFlowProvider>
);
