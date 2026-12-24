/**
 * iOS 홈 화면 위젯 확장 (@bacons/apple-targets). `npx expo prebuild` 때 Xcode 타깃이 생성된다.
 * App Group 은 app.json 의 ios.entitlements 와 같은 값을 쓴다(앱 ↔ 위젯 데이터·Keychain 공유).
 * 버튼(Button(intent:))이 iOS 17+ 라 deploymentTarget 17.0. iOS 16 이하는 앱만 쓰고 위젯은 제공하지 않는다.
 */
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'widget',
  name: 'GatjidolbomWidgetExtension',
  displayName: '같이돌봄',
  bundleIdentifier: '.widget',
  deploymentTarget: '17.0',
  frameworks: ['SwiftUI', 'WidgetKit', 'AppIntents'],
  entitlements: {
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
