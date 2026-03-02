# TestFarm 리팩토링 + 기능 추가 계획

## Phase 1: Shared 타입 보완 + any 제거
- [ ] shared/types.ts에 ScrcpyFrameMessage, ScrcpyInputMessage, InputEvent 타입 추가
- [ ] client/hooks/useWebSocket.ts — any → 제네릭/정확한 타입
- [ ] agent/src/index.ts:53 — input: any → InputEvent
- [ ] server agent.gateway.ts sendToComputer — data: any 정리

## Phase 2: Toast 알림 + 401 자동 로그아웃
- [ ] client/components/ui/Toast.tsx 컴포넌트 + useToast 훅 생성
- [ ] client/services/api.ts — 401 응답 시 토큰 삭제 + /login 리다이렉트
- [ ] AdminPage, DevicesPage, ComputerDetailPage — alert() → useToast()

## Phase 3: WebSocket 안정성
- [ ] client/hooks/useWebSocket.ts — connect_error 처리 + 상태 노출
- [ ] client/components/remote/RemoteScreen.tsx — Canvas 리사이즈 최적화

## Phase 4: 서버 개선
- [ ] main.ts — CORS origin 환경변수 기반 제한
- [ ] @nestjs/throttler Rate Limiting 적용
- [ ] GET /api/health 헬스체크 엔드포인트
- [ ] 요청 로깅 미들웨어 (NestJS Logger)

## Phase 5: 에이전트 개선
- [ ] adb.service.ts — getDeviceDetails 병렬화 (Promise.all)
- [ ] screen-capture.ts — kill 후 capturing 플래그 리셋 보장

## Phase 6: UI 기능 추가
- [ ] 다크모드 토글 버튼 (Layout 헤더)
- [ ] 디바이스 검색바 (DevicesPage)
- [ ] RemoteScreen 터치 피드백 (ripple effect)
- [ ] RemoteScreen 스크린샷 저장 버튼
- [ ] 네트워크 상태 배너 (오프라인 감지)

## Phase 7: 빌드 검증 + 커밋
- [ ] 전체 빌드 (npm run build)
- [ ] git commit
