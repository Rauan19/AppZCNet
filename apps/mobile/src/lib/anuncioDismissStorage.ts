import * as FileSystem from 'expo-file-system/legacy';

const DISMISS_FILE = `${FileSystem.documentDirectory}anuncios_entrada_dismissed.json`;

export async function loadDismissedAnuncioIds(): Promise<Set<string>> {
  try {
    const info = await FileSystem.getInfoAsync(DISMISS_FILE);
    if (!info.exists) return new Set();
    const raw = await FileSystem.readAsStringAsync(DISMISS_FILE);
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((x): x is string => typeof x === 'string'));
  } catch {
    return new Set();
  }
}

export async function markAnuncioDismissed(id: string): Promise<void> {
  const ids = await loadDismissedAnuncioIds();
  ids.add(id);
  await FileSystem.writeAsStringAsync(
    DISMISS_FILE,
    JSON.stringify([...ids]),
  );
}
