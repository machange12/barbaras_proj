import { describe, expect, it } from 'vitest';
import committed from './titles.ts?raw';
import { allItems } from './index';
import { titleIndex, titleRecordById, titleRecordFor } from './titles';
import { buildTitleIndex, renderTitleIndex } from './titlesSource';

/**
 * The title index exists so the entry chunk can name a route without
 * carrying the catalogue. Two things must stay true: the generated file is
 * the one the source produces, and every record describes a piece that
 * actually exists (in both directions — a record for nothing, or a piece
 * with no record, is how a deep link ends up titled "Page not found").
 */

describe('title index freshness', () => {
  it('matches what the source renders right now', () => {
    expect(renderTitleIndex()).toBe(committed);
  });

  it('carries the generated-file banner', () => {
    expect(committed.startsWith('/* GENERATED FILE')).toBe(true);
  });
});

describe('title index coverage', () => {
  it('has exactly one record per catalogue item', () => {
    expect(titleIndex).toHaveLength(allItems.length);
    expect(buildTitleIndex()).toHaveLength(allItems.length);
  });

  it('describes every item faithfully', () => {
    for (const item of allItems) {
      const record = titleRecordFor(item.room, item.slug);
      expect(record, `${item.room}/${item.slug}`).toBeDefined();
      expect(record?.id).toBe(item.id);
      expect(record?.title).toBe(item.title);
      expect(record?.status).toBe(item.status);
      expect(record?.date).toBe(item.date);
      expect(record?.summary).toBe(item.summary);
    }
  });

  it('resolves every record back to a real item', () => {
    const ids = new Set(allItems.map((item) => item.id));
    for (const record of titleIndex) {
      expect(ids.has(record.id), record.id).toBe(true);
      expect(titleRecordById(record.id)).toBe(record);
    }
  });

  it('is keyed by room and slug, not by title', () => {
    const first = allItems[0];
    if (!first) return;
    expect(titleRecordFor(first.room, first.slug)?.id).toBe(first.id);
    expect(titleRecordFor(first.room, 'not-a-slug')).toBeUndefined();
    expect(titleRecordById('not-an-id')).toBeUndefined();
  });

  it('is sorted by id so regeneration is byte-stable', () => {
    const ids = titleIndex.map((record) => record.id);
    expect(ids).toEqual([...ids].sort());
  });
});
