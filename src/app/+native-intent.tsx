import { mapNativePath } from '@/lib/nativeIntent';
import { useAuth } from '@/store/useAuth';

export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  return mapNativePath(path, useAuth.getState().status);
}
