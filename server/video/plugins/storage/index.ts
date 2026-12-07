import { StorageProviderPlugin } from '../../types';
import { cloudinaryStoragePlugin } from './cloudinary';
import { cloudflareR2StoragePlugin } from './cloudflareR2';

const STORAGE_PLUGINS = new Map<string, StorageProviderPlugin>([
  [cloudinaryStoragePlugin.providerCode, cloudinaryStoragePlugin],
  [cloudflareR2StoragePlugin.providerCode, cloudflareR2StoragePlugin]
]);

/**
 * Allows runtime registration of new cloud storage plugins (e.g., S3, Backblaze B2, or test mocks).
 */
export function registerStorageProviderPlugin(plugin: StorageProviderPlugin): void {
  STORAGE_PLUGINS.set(plugin.providerCode, plugin);
}

export function getStorageProviderPlugin(providerCode: string): StorageProviderPlugin | null {
  return STORAGE_PLUGINS.get(providerCode) || null;
}
