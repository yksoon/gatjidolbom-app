# ASC 배포 국가 제외 기록 (앱 6843891942)

- 실행: 2026-12-16 (사용자 승인), ASC API `PATCH /v1/territoryAvailabilities/{id}` available=false
- 전: 175개 판매 / 후: 144개 판매 (31개 제외, 실패 0)
- 제외: EU27, ISL, NOR, GBR, CHE (LIE는 App Store territory에 없어 해당 없음)
- 재조회로 31개 모두 available=false 확인. availableInNewTerritories=true 유지(미변경).
