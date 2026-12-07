import React, { useMemo, useState } from 'react';
import { Plus, Search, Star } from 'lucide-react';
import type { CatalogComponent } from '../types/v2';
import { ResourceIcon } from '../components/ResourceIcon';

const MOST_USED_IDS = new Set([
  'azure.resource-group',
  'azure.virtual-network',
  'azure.subnet',
  'azure.network-security-group',
  'azure.linux-vm',
  'azure.storage-account',
  'azure.key-vault',
  'azure.postgresql-flexible',
  'azure.app-service',
  'azure.load-balancer',
]);

interface ComponentCatalogProps {
  catalog: CatalogComponent[];
  onAddComponent: (item: CatalogComponent) => void;
}

export const ComponentCatalog: React.FC<ComponentCatalogProps> = ({ catalog, onAddComponent }) => {
  const [query, setQuery] = useState('');

  const { mostUsed, grouped } = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = catalog.filter(
      (c) =>
        !q ||
        c.displayName.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.id.toLowerCase().includes(q)
    );
    const popular = !q ? filtered.filter((c) => MOST_USED_IDS.has(c.id)) : [];
    const map = new Map<string, CatalogComponent[]>();
    for (const item of filtered) {
      if (!map.has(item.category)) map.set(item.category, []);
      map.get(item.category)!.push(item);
    }
    return { mostUsed: popular, grouped: Array.from(map.entries()) };
  }, [catalog, query]);

  const renderCard = (item: CatalogComponent, prefix = '') => (
    <div
      key={`${prefix}${item.id}`}
      draggable
      title={item.description}
      onDragStart={(e) => {
        e.dataTransfer.setData('application/terraps-catalog', item.id);
        e.dataTransfer.effectAllowed = 'move';
      }}
      className="group flex items-center justify-between gap-2 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 hover-border-accent px-2.5 py-2 cursor-grab active:cursor-grabbing transition"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <span className="w-8 h-8 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 flex items-center justify-center shrink-0">
          <ResourceIcon name={item.id} className="w-4.5 h-4.5" />
        </span>
        <div className="min-w-0">
          <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-100 truncate">
            {item.displayName}
          </div>
          <div className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
            {item.description}
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => onAddComponent(item)}
        title={`Add ${item.displayName}`}
        aria-label={`Add ${item.displayName}`}
        className="p-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:text-accent cursor-pointer shrink-0"
      >
        <Plus className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  return (
    <aside className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 p-3.5 flex flex-col gap-3 h-full max-h-[76vh] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <div>
        <h2 className="text-xs font-bold uppercase tracking-wider text-zinc-800 dark:text-zinc-100">
          Azure Catalog
        </h2>
        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Drag onto canvas or click +
        </p>
      </div>

      <div className="relative">
        <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-2.5 top-2.5" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter Azure services..."
          className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 pl-8 pr-2.5 py-1.5 text-xs"
        />
      </div>

      <div className="flex-1 overflow-y-auto pr-1 flex flex-col gap-3">
        {mostUsed.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-accent px-1 flex items-center gap-1">
              <Star className="w-3 h-3" /> Most Used Azure
            </div>
            {mostUsed.map((item) => renderCard(item, 'popular-'))}
          </div>
        )}

        {grouped.map(([category, items]) => (
          <div key={category} className="flex flex-col gap-1.5">
            <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 px-1">
              {category}
            </div>
            {items.map((item) => renderCard(item))}
          </div>
        ))}
      </div>
    </aside>
  );
};
