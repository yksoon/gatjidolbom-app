import { requireOptionalNativeModule } from 'expo';

import type { GatjidolbomShortcutsNativeModule } from './GatjidolbomShortcuts.types';

/** 웹·Jest·Expo Go·모듈 미포함 빌드(1.1.1 이하)에서는 null → 호출부는 아무것도 하지 않는다. */
export default requireOptionalNativeModule<GatjidolbomShortcutsNativeModule>('GatjidolbomShortcuts');
