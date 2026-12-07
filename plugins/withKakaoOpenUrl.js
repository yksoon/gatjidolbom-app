// Expo SDK 58 템플릿은 scene 기반 라이프사이클이라 @react-native-seoul/kakao-login 의
// AppDelegate 패치(application(_:open:options:))가 적용되지 않는다. 카카오톡 앱에서 돌아오는
// URL(kakao{앱키}://oauth)을 SDK 로 넘기는 override 를 직접 주입한다.
const { withAppDelegate } = require('@expo/config-plugins');

const MARK = 'kakao_login.RNKakaoLogins.isKakaoTalkLoginUrl';
const METHOD = `
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    if kakao_login.RNKakaoLogins.isKakaoTalkLoginUrl(url) {
      return kakao_login.RNKakaoLogins.handleOpen(url)
    }
    // 카카오톡에서 취소하면 kakao{키}:// 가 아니라 앱 기본 스킴(gatjidolbom:///oauth?error=…)으로 돌아와 Expo Router 가
    // 없는 라우트로 열어 버린다. 이 URL 은 SDK 에 넘겨 보고(처리 여부는 무관) Linking 으로는 전달하지 않는다.
    if url.path == "/oauth" || url.host == "oauth" {
      _ = kakao_login.RNKakaoLogins.handleOpen(url)
      return true
    }
    return super.application(app, open: url, options: options)
  }
`;

module.exports = function withKakaoOpenUrl(config) {
  return withAppDelegate(config, (cfg) => {
    let c = cfg.modResults.contents;
    if (cfg.modResults.language !== 'swift' || c.includes(MARK)) return cfg;
    if (!c.includes('import kakao_login')) c = c.replace('internal import Expo', 'internal import Expo\nimport kakao_login');
    const anchor = '\n}\n\nclass ReactNativeDelegate';
    if (!c.includes(anchor)) throw new Error('withKakaoOpenUrl: AppDelegate 구조가 달라 URL override 를 넣지 못했어요.');
    cfg.modResults.contents = c.replace(anchor, `${METHOD}}\n\nclass ReactNativeDelegate`);
    return cfg;
  });
};
