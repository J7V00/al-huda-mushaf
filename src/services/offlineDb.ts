import { openDB, DBSchema, IDBPDatabase } from 'idb';
import { MushafPageData, SurahMeta } from '../types/quran';

interface BayaanDBSchema extends DBSchema {
  surahs: {
    key: string;
    value: SurahMeta[];
  };
  pages: {
    key: number;
    value: MushafPageData;
  };
  tafsir: {
    key: string; // `${edition}:${surah}:${ayah}`
    value: {
      key: string;
      text: string;
      fetchedAt: number;
    };
  };
  surahPages: {
    key: number; // surahNumber -> startPage
    value: number;
  };
}

let dbPromise: Promise<IDBPDatabase<BayaanDBSchema>> | null = null;

function getDb(): Promise<IDBPDatabase<BayaanDBSchema>> {
  if (!dbPromise) {
    dbPromise = openDB<BayaanDBSchema>('bayaan-quran-offline', 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('surahs')) {
          db.createObjectStore('surahs');
        }
        if (!db.objectStoreNames.contains('pages')) {
          db.createObjectStore('pages', { keyPath: 'pageNumber' });
        }
        if (!db.objectStoreNames.contains('tafsir')) {
          db.createObjectStore('tafsir', { keyPath: 'key' });
        }
        if (!db.objectStoreNames.contains('surahPages')) {
          db.createObjectStore('surahPages');
        }
      },
    });
  }
  return dbPromise;
}

export async function getCachedSurahs(): Promise<SurahMeta[] | undefined> {
  try {
    const db = await getDb();
    return await db.get('surahs', 'all');
  } catch {
    return undefined;
  }
}

export async function setCachedSurahs(surahs: SurahMeta[]): Promise<void> {
  try {
    const db = await getDb();
    await db.put('surahs', surahs, 'all');
  } catch {
    // ignore quota errors gracefully
  }
}

export async function getCachedPage(pageNumber: number): Promise<MushafPageData | undefined> {
  try {
    const db = await getDb();
    return await db.get('pages', pageNumber);
  } catch {
    return undefined;
  }
}

export async function setCachedPage(pageData: MushafPageData): Promise<void> {
  try {
    const db = await getDb();
    await db.put('pages', pageData);
  } catch {
    // ignore
  }
}

export async function getCachedPageCount(): Promise<number> {
  try {
    const db = await getDb();
    return await db.count('pages');
  } catch {
    return 0;
  }
}

export async function getAllCachedPages(): Promise<MushafPageData[]> {
  try {
    const db = await getDb();
    return await db.getAll('pages');
  } catch {
    return [];
  }
}

export async function clearCachedPages(): Promise<void> {
  try {
    const db = await getDb();
    await db.clear('pages');
    await db.clear('tafsir');
  } catch {
    // ignore
  }
}

export async function getCachedTafsir(key: string): Promise<string | undefined> {
  try {
    const db = await getDb();
    const record = await db.get('tafsir', key);
    return record?.text;
  } catch {
    return undefined;
  }
}

export async function setCachedTafsir(key: string, text: string): Promise<void> {
  try {
    const db = await getDb();
    await db.put('tafsir', { key, text, fetchedAt: Date.now() });
  } catch {
    // ignore
  }
}

export async function getCachedSurahStartPage(surahNumber: number): Promise<number | undefined> {
  try {
    const db = await getDb();
    return await db.get('surahPages', surahNumber);
  } catch {
    return undefined;
  }
}

export async function setCachedSurahStartPage(surahNumber: number, page: number): Promise<void> {
  try {
    const db = await getDb();
    await db.put('surahPages', page, surahNumber);
  } catch {
    // ignore
  }
}
