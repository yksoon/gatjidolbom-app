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
Sign in with Apple, Google, Kakao, Naver and email are offered. Kakao and Naver are Korean services and are optional. Sign in with Apple is offered alongside the other social logins (Guideline 4.8).

**Account deletion (5.1.1(v))**
Settings tab > "회원 탈퇴" (Delete account) > confirm twice. The account and the user's check-in records are deleted in-app; a space left with no other member is deleted entirely. For Sign in with Apple users, the app asks for one Apple confirmation and revokes the Sign in with Apple token via Apple's REST API as part of deletion.

**Children's data**
Parents may optionally enter a baby's name or nickname and birth date (or due date) so the Today tab can show how many days the family has been together. A due date is stored only after a separate explicit consent, which can be withdrawn at any time. This information is visible only to members of the private family space and is not used for advertising or analytics. No photos of children are collected. Only the adult users sign in. The app is not directed to children and has no Kids Category listing.

**Home Screen widget (iOS 17 or later)**
Two widgets (small and medium) show the next care item. Open the app once after signing in so the widget can load the schedule, then add the widget from the Home Screen. Tapping "완료" (Done) records the care item without opening the app; tapping anywhere else opens the app. The widget uses a separate token that can only read today's completion status and mark a care item as done; it cannot sign in to the account. The token is removed from the device on sign-out.

**Home Screen quick actions (new in 1.1.2)**
Long-press the app icon to see up to two of today's unfinished care items (the most recent past one and the next one). Open the app once after signing in and have at least one unfinished item scheduled for today so the items appear. Choosing one opens the app, records the item as done and shows an Undo button for 6 seconds. The items are removed on sign-out.

**Advertising**
Google AdMob banner ads for the free plan only: personalized ads allowed (consent via Google UMP where required), no App Tracking Transparency prompt, no IDFA access. No ad is shown next to the check-in button, on login, onboarding or bottom sheets. There is no in-app purchase or subscription in this version.

**User-generated content / reporting (1.2)**
All content lives in a private family space that only invited members can see, joined by an invite code. There is no public feed, search, profile discovery or chat with strangers, so UGC reporting/blocking tools are not applicable.

**Ad consent (EEA / UK, 2026-12-16 addition for 1.0.5)**
In the European Economic Area and the United Kingdom, a consent screen from Google's User Messaging Platform (UMP) is shown before any ad is requested. Ad personalization follows that choice and the device settings. The choice can be changed in Settings > "광고 개인정보 옵션" (shown only in those regions). Consent information is stored on the device only.

**Notifications**
Push permission is requested only after the user taps "알림 켜기" (Turn on notifications) in a card, never at launch. Notifications are schedule reminders and the partner's check-ins.

**Language**
The app is available in four languages: English, Korean, Japanese, and Spanish. By default it follows the device language (any other language shows English). The language can also be changed in the Settings tab.
