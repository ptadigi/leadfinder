import { EventEmitter } from 'events';

/**
 * Global event bus cho real-time SSE streaming.
 * File riêng biệt để tránh circular dependency giữa server.ts và scraper modules.
 *
 * Events:
 *   - 'update' → { type: 'start' | 'log' | 'lead_found' | 'complete' | 'error', ... }
 */
export const scrapeEvents = new EventEmitter();
scrapeEvents.setMaxListeners(50);
