import { requireOptionalNativeModule } from 'expo';

import type { GatjidolbomWidgetNativeModule } from './GatjidolbomWidget.types';

/** 웹·Jest·Expo Go·모듈 미포함 빌드에서는 null → 호출부는 아무것도 하지 않는다. */
export default requireOptionalNativeModule<GatjidolbomWidgetNativeModule>('GatjidolbomWidget');
