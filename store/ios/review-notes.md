# App Review Notes (English) — paste into ASC "App Review Information > Notes"

연락처(이름·전화·이메일)는 ASC 입력란에 직접 적는다. 이 파일에는 넣지 않는다.
데모 계정은 원격 작업(release-remote-steps.md)에서 만든 뒤 아래 칸을 채워 붙여 넣는다.

---

**Demo account (email sign-in, no 2-step verification):**
- Email: `<DEMO_EMAIL — fill after creating the account>`
- Password: `<DEMO_PASSWORD — fill in ASC only; do not commit>`
- On the login screen, tap "이메일로 계속하기" (Continue with email) and sign in. The demo account already belongs to a family space with sample schedules and check-ins.

**What the app is**
Gatji Dolbom ("Caring Together") is a private shared space for two parents (a couple) to share childcare schedules, one-tap check-ins ("I took care of it"), and a gentle log of the care finished each day. It is not a competition or scoreboard: the care log screen lists the care finished on a given day in time order, with kind reactions only, and shows no per-person totals, percentages or rankings.

**Sign in**
Sign in with Apple, Google, Kakao, Naver and email are offered. Kakao and Naver are Korean services; they are not required to use the app (Sign in with Apple, Google and email are always available). Reviewers can use the demo email account above or Sign in with Apple. Sign in with Apple is offered alongside the other social logins (Guideline 4.8).

**Account deletion (5.1.1(v))**
Settings tab > "회원 탈퇴" (Delete account) > confirm twice. The account and the user's check-in records are deleted in-app; a space left with no other member is deleted entirely. For Sign in with Apple users, the app asks for one Apple confirmation and revokes the Sign in with Apple token via Apple's REST API as part of deletion.

**Children's data**
The app does not collect any child's personal information (no names, photos, birth dates or health data). Only the two adult users sign in. The app is not directed to children and has no Kids Category listing.

**Advertising**
Google AdMob banner ads for the free plan only: personalized ads allowed (consent via Google UMP where required), no App Tracking Transparency prompt, no IDFA access. No ad is shown next to the check-in button, on login, onboarding or bottom sheets. There is no in-app purchase or subscription in this version.

**User-generated content / reporting (1.2)**
All content (schedules, check-ins, reactions) lives in a private family space that only invited members (the couple) can see, joined by an invite code. There is no public feed, search, profile discovery, chat with strangers or content shared with other users, so reporting/blocking tools for UGC are not applicable.

**Ad consent (EEA / UK, 2026-12-16 addition for 1.0.5)**
Users in the European Economic Area and the United Kingdom see a consent screen before ads are requested. The screen is provided by Google's User Messaging Platform (UMP) using the message configured in the AdMob console. No ad is requested before consent in those regions. Ad personalization follows the device settings and the consent choice (personalized ads are allowed from 2026-12-16), and no App Tracking Transparency prompt is shown. Users in other regions do not see the consent screen. The choice can be changed later from Settings > "광고 개인정보 옵션" (shown only in those regions). The consent information is stored on the device only. The app does not send it to its own servers.

**Notifications**
Push permission is requested only after the user taps "알림 켜기" (Turn on notifications) in a card, never at launch. Notifications are schedule reminders and the partner's check-ins.

**Language**
The UI follows the device language in four languages: English, Korean, Japanese, and Spanish. Any other device language shows English. There is no in-app language picker; the language follows the iOS/Android system (or per-app) setting.
