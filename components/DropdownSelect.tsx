'use client';

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { LuCheck, LuChevronDown, LuSearch } from 'react-icons/lu';

export type DropdownOption = {
  value: string;
  label: string;
  secondaryLabel?: string;
  optionTitle?: string;
  optionDescription?: string;
  searchText?: string;
  leading?: ReactNode;
};

type DropdownSelectProps = {
  options: DropdownOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  ariaLabel: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyMessage?: string;
  className?: string;
  portal?: boolean;
  portalContainer?: HTMLElement | null;
};

function normalize(value: string) {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('vi').replace(/đ/g, 'd');
}

export default function DropdownSelect({
  options,
  value,
  onChange,
  placeholder,
  ariaLabel,
  name,
  required = false,
  disabled = false,
  searchable = false,
  searchPlaceholder = 'Tìm kiếm...',
  emptyMessage = 'Không có kết quả phù hợp.',
  className = '',
  portal = false,
  portalContainer,
}: DropdownSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const [popoverStyle, setPopoverStyle] = useState<CSSProperties>();
  const listId = useId();
  const selected = options.find((option) => option.value === value);
  const filteredOptions = useMemo(() => {
    const needle = normalize(query.trim());
    if (!searchable || !needle) return options;
    return options.filter((option) => normalize(option.searchText ?? `${option.label} ${option.secondaryLabel ?? ''}`).includes(needle));
  }, [options, query, searchable]);

  useEffect(() => {
    if (!open) return;
    if (disabled) {
      setOpen(false);
      return;
    }
    if (searchable) searchRef.current?.focus();
    else listRef.current?.focus();
  }, [disabled, open, searchable]);

  useLayoutEffect(() => {
    if (!open || !portal) return;
    const positionPopover = () => {
      const trigger = triggerRef.current;
      const popover = popoverRef.current;
      const list = listRef.current;
      if (!trigger || !popover || !list) return;
      const rect = trigger.getBoundingClientRect();
      const gap = 6;
      const margin = 8;
      const above = rect.top - gap - margin;
      const below = window.innerHeight - rect.bottom - gap - margin;
      const listLimit = parseFloat(getComputedStyle(list).maxHeight) || list.scrollHeight;
      const height = popover.offsetHeight - list.offsetHeight + Math.min(listLimit, list.scrollHeight);
      const placeAbove = below < height && above > below;
      const width = Math.min(rect.width, window.innerWidth - margin * 2);
      setPopoverStyle({
        position: 'fixed',
        top: placeAbove ? 'auto' : rect.bottom + gap,
        bottom: placeAbove ? window.innerHeight - rect.top + gap : 'auto',
        left: Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin)),
        width,
        maxHeight: placeAbove ? above : below,
        zIndex: 1000,
      });
    };
    positionPopover();
    window.addEventListener('resize', positionPopover);
    window.addEventListener('scroll', positionPopover, true);
    return () => {
      window.removeEventListener('resize', positionPopover);
      window.removeEventListener('scroll', positionPopover, true);
    };
  }, [open, portal, searchable, options.length]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!rootRef.current?.contains(target) && !popoverRef.current?.contains(target)) setOpen(false);
    };
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (portalContainer) event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onEscape);
    };
  }, [open, portalContainer]);

  function choose(option: DropdownOption) {
    onChange(option.value);
    setOpen(false);
    setQuery('');
    triggerRef.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement | HTMLDivElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => Math.min(index + 1, filteredOptions.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && filteredOptions[activeIndex]) {
      event.preventDefault();
      choose(filteredOptions[activeIndex]);
    }
  }

  const popover = open ? <div ref={popoverRef} className={`dropdown-select-popover${portal ? ' dropdown-select-popover-portal' : ''}`} style={portal ? popoverStyle : undefined}>
    {searchable ? <div className="dropdown-select-search"><LuSearch aria-hidden="true" /><input ref={searchRef} type="search" value={query} placeholder={searchPlaceholder} aria-label={searchPlaceholder} aria-controls={listId} aria-activedescendant={filteredOptions[activeIndex] ? `${listId}-option-${activeIndex}` : undefined} onChange={(event) => { setQuery(event.target.value); setActiveIndex(0); }} onKeyDown={handleKeyDown} /></div> : null}
    <div ref={listRef} className="dropdown-select-options" id={listId} role="listbox" aria-label={ariaLabel} tabIndex={searchable ? undefined : -1} aria-activedescendant={!searchable && filteredOptions[activeIndex] ? `${listId}-option-${activeIndex}` : undefined} onKeyDown={searchable ? undefined : handleKeyDown}>
      {filteredOptions.length ? filteredOptions.map((option, index) => <div
        id={`${listId}-option-${index}`}
        className={`dropdown-select-option${value === option.value ? ' is-selected' : ''}${activeIndex === index ? ' is-active' : ''}`}
        role="option"
        aria-selected={value === option.value}
        key={option.value}
        onMouseEnter={() => setActiveIndex(index)}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => choose(option)}
      >
        {option.leading ? <span className="dropdown-select-leading">{option.leading}</span> : null}
        <span className="dropdown-select-copy"><strong>{option.optionTitle ?? option.label}</strong>{(option.optionDescription ?? option.secondaryLabel) ? <small>{option.optionDescription ?? option.secondaryLabel}</small> : null}</span>
        <LuCheck className="dropdown-select-check" aria-hidden="true" />
      </div>) : <div className="dropdown-select-empty">{emptyMessage}</div>}
    </div>
  </div> : null;

  function toggleOpen() {
    if (!open) {
      setQuery('');
      const selectedIndex = options.findIndex((option) => option.value === value);
      setActiveIndex(Math.max(selectedIndex, 0));
    }
    setOpen((current) => !current);
  }

  return (
    <div className={`dropdown-select ${open ? 'is-open ' : ''}${className}`.trim()} ref={rootRef}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        ref={triggerRef}
        className={`dropdown-select-trigger${open ? ' is-open' : ''}`}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-required={required || undefined}
        aria-invalid={required && !value ? true : undefined}
        onClick={toggleOpen}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            if (!open) toggleOpen();
          }
        }}
      >
        <span className="dropdown-select-value">
          {selected ? <>
            {selected.leading ? <span className="dropdown-select-leading">{selected.leading}</span> : null}
            <span className="dropdown-select-copy"><strong>{selected.label}</strong>{selected.secondaryLabel ? <small>{selected.secondaryLabel}</small> : null}</span>
          </> : <span className="dropdown-select-placeholder">{placeholder}</span>}
        </span>
        <LuChevronDown aria-hidden="true" />
      </button>
      {portal && popover ? createPortal(popover, portalContainer ?? document.body) : popover}
    </div>
  );
}
