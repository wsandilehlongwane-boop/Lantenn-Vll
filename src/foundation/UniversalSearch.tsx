import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Search, X } from 'lucide-react';
import { EnterpriseState } from '../enterprise/types';
import {
  FoundationSectionId,
  FoundationTask,
  SearchResultItem,
  searchFoundation,
} from './navigation';

interface UniversalSearchProps {
  variant: 'hero' | 'header';
  enterpriseState: EnterpriseState;
  tasks: FoundationTask[];
  onNavigate: (section: FoundationSectionId, subView?: string) => void;
  placeholder?: string;
}

export function UniversalSearch({
  variant,
  enterpriseState,
  tasks,
  onNavigate,
  placeholder = 'Search buildings, tenants, maintenance, or tasks',
}: UniversalSearchProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(
    () => searchFoundation(query, enterpriseState, tasks),
    [query, enterpriseState, tasks]
  );

  const groupedResults = useMemo(() => {
    const groups = new Map<SearchResultItem['category'], SearchResultItem[]>();
    for (const item of results) {
      const list = groups.get(item.category) ?? [];
      list.push(item);
      groups.set(item.category, list);
    }
    return Array.from(groups.entries());
  }, [results]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const handleSelect = (item: SearchResultItem) => {
    onNavigate(item.section, item.subView);
    setOpen(false);
    setQuery('');
    inputRef.current?.blur();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      inputRef.current?.blur();
      return;
    }
    if (!open) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((idx) => (results.length > 0 ? (idx + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((idx) =>
        results.length > 0 ? (idx - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      handleSelect(results[activeIndex]);
    }
  };

  const isHero = variant === 'hero';

  return (
    <div
      ref={containerRef}
      className={`relative w-full ${isHero ? 'mx-auto max-w-[560px]' : 'max-w-[440px]'}`}
    >
      <div
        className={`flex items-center rounded-full border bg-white transition-all ${
          isHero
            ? 'h-12 px-5 search-pill-shadow'
            : 'h-10 px-4 search-pill-shadow-sm'
        } ${
          open
            ? 'border-[#142B6F] ring-2 ring-[#142B6F]/10'
            : 'border-[#DCE1E8] hover:border-[#B6C4D8]'
        }`}
      >
        <Search
          className={`shrink-0 text-[#333F4F] ${isHero ? 'h-[18px] w-[18px]' : 'h-4 w-4'}`}
          strokeWidth={2}
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder={isHero ? 'Search' : placeholder}
          aria-label="Universal Search"
          data-testid={isHero ? 'hero-universal-search' : 'header-universal-search'}
          className={`w-full bg-transparent text-[#1D2533] placeholder:text-[#7C8798] focus:outline-none ${
            isHero ? 'ml-3 text-[15px]' : 'ml-2.5 text-[14px]'
          }`}
        />
        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              inputRef.current?.focus();
            }}
            aria-label="Clear search"
            className="ml-2 rounded-full p-1 text-[#7C8798] transition-colors hover:bg-[#F5F6F8] hover:text-[#1D2533]"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {open && (
        <div
          role="listbox"
          className="flyout-shadow absolute left-0 right-0 top-[calc(100%+8px)] z-50 max-h-[380px] overflow-y-auto rounded-2xl border border-[#DCE1E8] bg-white py-2"
        >
          {results.length === 0 ? (
            <div className="px-5 py-6 text-center text-[13px] text-[#7C8798]">
              No matching records for &ldquo;{query}&rdquo;.
            </div>
          ) : (
            groupedResults.map(([category, items]) => (
              <div key={category} className="py-1">
                <div className="px-4 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#7C8798]">
                  {category}
                </div>
                {items.map((item) => {
                  const flatIdx = results.findIndex((r) => r.id === item.id);
                  const isHighlighted = flatIdx === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelect(item)}
                      onMouseEnter={() => setActiveIndex(flatIdx)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left transition-colors ${
                        isHighlighted ? 'bg-[#EEF5FF]' : 'hover:bg-[#F5F6F8]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-medium text-[#1D2533]">
                          {item.title}
                        </div>
                        <div className="truncate text-[12px] text-[#5B6777]">
                          {item.subtitle}
                        </div>
                      </div>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-[#7C8798]" />
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
