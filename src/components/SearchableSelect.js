'use client';

/**
 * @file SearchableSelect.js
 * @description Searchable dropdown component for VisitAdmin with real-time search,
 * keyboard accessibility, custom option support, and responsive floating menu.
 */

import React, { useState, useRef, useEffect, useMemo } from 'react';
import { Search, ChevronDown, Check, X } from 'lucide-react';

export default function SearchableSelect({
  options = [],
  value = '',
  onChange,
  placeholder = 'Select option...',
  searchPlaceholder = 'Search options...',
  disabled = false,
  error = '',
  className = '',
  dropdownClassName = '',
  allowClear = false,
  allowCustom = false,
  customOptionLabel = '+ Custom Option...',
  customOptionValue = 'CUSTOM',
  name = '',
  id = '',
  renderTrigger = null,
  align = 'left'
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const containerRef = useRef(null);
  const searchInputRef = useRef(null);

  const normalizedOptions = useMemo(() => {
    if (!Array.isArray(options)) return [];
    return options.map((opt) => {
      if (typeof opt === 'string' || typeof opt === 'number') {
        return { value: String(opt), label: String(opt) };
      }
      return {
        value: String(opt.value !== undefined ? opt.value : opt._id || opt.id || opt.label || ''),
        label: String(opt.label || opt.name || opt.title || opt.value || ''),
        subtext: opt.subtext || opt.country || '',
        flag: opt.flag || '',
        disabled: Boolean(opt.disabled),
        isCustomTrigger: opt.isCustomTrigger || opt.value === customOptionValue
      };
    });
  }, [options, customOptionValue]);

  const selectedOption = useMemo(() => {
    const valStr = String(value || '');
    return (
      normalizedOptions.find((opt) => opt.value === valStr) ||
      normalizedOptions.find((opt) => opt.value.toLowerCase() === valStr.toLowerCase()) ||
      null
    );
  }, [normalizedOptions, value]);

  const filteredOptions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return normalizedOptions;
    return normalizedOptions.filter((opt) => {
      const matchLabel = opt.label.toLowerCase().includes(q);
      const matchSub = opt.subtext ? opt.subtext.toLowerCase().includes(q) : false;
      const matchVal = opt.value.toLowerCase().includes(q);
      return matchLabel || matchSub || matchVal;
    });
  }, [normalizedOptions, searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutsideClick);
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        if (searchInputRef.current) {
          searchInputRef.current.focus();
        }
      }, 40);
    }
  }, [isOpen]);

  const handleToggleOpen = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      if (!prev) setSearchQuery('');
      return !prev;
    });
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  const handleSelect = (opt) => {
    if (opt.disabled) return;
    if (onChange) {
      onChange(opt.value, opt);
    }
    setIsOpen(false);
  };

  const handleCustomSelect = () => {
    if (onChange) {
      onChange(customOptionValue, { value: customOptionValue, label: customOptionLabel });
    }
    setIsOpen(false);
  };

  return (
    <div
      ref={containerRef}
      className={`relative text-left ${isOpen ? 'z-50' : ''}`}
      onKeyDown={handleKeyDown}
      id={id ? `${id}-container` : undefined}
    >
      {renderTrigger ? (
        <div id={id} onClick={handleToggleOpen} className={className || 'cursor-pointer'}>
          {renderTrigger({ selectedOption, isOpen, disabled })}
        </div>
      ) : (
        <button
          type="button"
          id={id}
          name={name}
          disabled={disabled}
          onClick={handleToggleOpen}
          className={`w-full flex items-center justify-between rounded-lg border bg-white px-3 py-2 text-sm text-zinc-900 transition-all cursor-pointer select-none focus:outline-none ${
            disabled ? 'opacity-50 cursor-not-allowed' : ''
          } ${
            error
              ? 'border-rose-500 ring-2 ring-rose-500/30 bg-rose-500/5'
              : isOpen
              ? 'border-amber-400 ring-2 ring-amber-400/20'
              : 'border-zinc-200 hover:border-zinc-400'
          } ${className}`}
        >
          <span className="truncate text-left font-medium">
            {selectedOption ? (
              <span className="flex items-center gap-1.5 truncate">
                {selectedOption.flag && <span className="text-sm shrink-0">{selectedOption.flag}</span>}
                <span className="truncate">{selectedOption.label}</span>
              </span>
            ) : value ? (
              <span className="truncate">{String(value)}</span>
            ) : (
              <span className="text-zinc-400">{placeholder}</span>
            )}
          </span>
          <div className="flex items-center gap-1 shrink-0 ml-2">
            {allowClear && value && !disabled && (
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => {
                  e.stopPropagation();
                  if (onChange) onChange('', { value: '', label: '' });
                }}
                className="p-0.5 rounded-full hover:bg-zinc-100 text-zinc-400 hover:text-zinc-700 cursor-pointer"
                title="Clear selection"
              >
                <X className="h-3.5 w-3.5" />
              </span>
            )}
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-zinc-500 transition-transform duration-200 ${
                isOpen ? 'rotate-180 text-amber-500' : ''
              }`}
            />
          </div>
        </button>
      )}

      {isOpen && (
        <div
          className={`absolute ${align === 'right' ? 'right-0' : 'left-0'} top-full mt-1.5 z-50 min-w-[260px] w-full rounded-xl border border-zinc-200 bg-white text-zinc-900 shadow-2xl overflow-hidden ${dropdownClassName}`}
        >
          <div className="p-2 border-b border-zinc-100 bg-zinc-50/70">
            <div className="relative flex items-center">
              <Search className="absolute left-2.5 h-3.5 w-3.5 text-zinc-400 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={searchPlaceholder}
                className="w-full bg-white rounded-lg border border-zinc-200 pl-8 pr-7 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-400 transition-all"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    searchInputRef.current?.focus();
                  }}
                  className="absolute right-2 p-0.5 rounded text-zinc-400 hover:text-zinc-700 cursor-pointer"
                  title="Clear search"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1 text-xs space-y-0.5 overscroll-contain">
            {filteredOptions.length === 0 ? (
              <div className="py-5 text-center text-zinc-400">
                <p className="font-medium text-xs">No matching categories found</p>
                <p className="text-[11px] text-zinc-400/80 mt-0.5">Try searching with a different keyword</p>
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedOption?.value === opt.value;
                return (
                  <button
                    key={opt.value + '::' + opt.label}
                    type="button"
                    disabled={opt.disabled}
                    onClick={() => handleSelect(opt)}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left transition-colors ${
                      opt.disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
                    } ${
                      isSelected
                        ? 'bg-zinc-900 text-white font-semibold'
                        : opt.disabled
                        ? 'text-zinc-400'
                        : 'text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950'
                    }`}
                  >
                    <span className="truncate">{opt.label}</span>
                    {isSelected && <Check className="h-3.5 w-3.5 text-amber-400 shrink-0 ml-2" />}
                  </button>
                );
              })
            )}

            {allowCustom && (
              <div className="pt-1 mt-1 border-t border-zinc-100">
                <button
                  type="button"
                  onClick={handleCustomSelect}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-amber-600 font-bold hover:bg-amber-50 transition-colors cursor-pointer"
                >
                  <span>{customOptionLabel}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
