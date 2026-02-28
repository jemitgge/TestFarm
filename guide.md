# TestFarm - 원격 디바이스 테스트팜

USB로 연결된 모바일 디바이스를 웹 브라우저에서 원격으로 조작할 수 있는 테스트팜 시스템입니다.

## 시스템 구조

```
┌──────────────────────────────────────────────────┐
│              TestFarm Server (중앙)                │
│   NestJS + PostgreSQL + React(Vite)               │
│   - 대시보드 UI (디바이스/컴퓨터 현황)               │
│   - OAuth 인증 (Google / Microsoft)               │
│   - WebSocket 기반 에이전트 통신                    │
│   - ws-scrcpy 스트림 프록시                         │
└──────────┬─────────────────────┬──────────────────┘
           │ WebSocket            │ WebSocket
    ┌──────▼──────┐        ┌──────▼──────┐
    │  Agent PC-1  │        │  Agent PC-2  │
    │  (ws-scrcpy) │        │  (ws-scrcpy) │
    │  📱📱📱      │        │  📱📱        │
    └─────────────┘        └─────────────┘
```

## 기술 스택

| 구분 | 기술 |
|------|------|
| 서버 백엔드 | TypeScript + NestJS (Clean Architecture) |
| 데이터베이스 | PostgreSQL 16 + TypeORM |
| 프론트엔드 | React 18 + Vite + TypeScript + Tailwind CSS |
| 에이전트 | TypeScript + Node.js + ADB + ws-scrcpy |
| 인증 | Passport.js (Google/MS OAuth) + JWT |
| 실시간 통신 | Socket.IO (WebSocket) |
| 패키지 관리 | npm workspaces (모노레포) |

---

## 빠른 시작 (개발 환경)

### 사전 요구사항

- Node.js 18+
- Docker & Docker Compose
- (에이전트용) ADB (Android Debug Bridge)

### 1. 저장소 클론 & 의존성 설치

```bash
git clone <repository-url>
cd TestFarm
npm install
```

### 2. PostgreSQL 실행

```bash
docker compose up -d
```

PostgreSQL이 `localhost:5432`에서 실행됩니다.
- DB: `testfarm`
- User: `testfarm`
- Password: `testfarm_dev`

### 3. 환경 변수 설정

```bash
cp server/.env.example server/.env  # 또는 기존 .env 확인
```

주요 환경 변수 (`server/.env`):

| 변수 | 기본값 | 설명 |
|------|--------|------|
| `PORT` | `3000` | 서버 포트 |
| `DB_HOST` | `localhost` | PostgreSQL 호스트 |
| `DB_PORT` | `5432` | PostgreSQL 포트 |
| `DB_USERNAME` | `testfarm` | DB 사용자명 |
| `DB_PASSWORD` | `testfarm_dev` | DB 비밀번호 |
| `DB_DATABASE` | `testfarm` | DB 이름 |
| `DB_SYNC` | `true` | TypeORM 자동 동기화 (개발용) |
| `JWT_SECRET` | - | JWT 서명 키 |
| `JWT_EXPIRES_IN` | `7d` | JWT 만료 기간 |
| `GOOGLE_CLIENT_ID` | - | Google OAuth 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | - | Google OAuth 시크릿 |
| `MS_CLIENT_ID` | - | Microsoft OAuth 클라이언트 ID |
| `MS_CLIENT_SECRET` | - | Microsoft OAuth 시크릿 |
| `REGISTRATION_TOKEN` | - | 에이전트 등록 토큰 |
| `CLIENT_URL` | `http://localhost:5173` | 프론트엔드 URL |

### 4. 개발 서버 실행

```bash
# 터미널 1 - 공유 패키지 빌드
npm run build:shared

# 터미널 2 - 서버 (http://localhost:3000)
npm run dev:server

# 터미널 3 - 클라이언트 (http://localhost:5173)
npm run dev:client
```

브라우저에서 `http://localhost:5173`으로 접속합니다.

### 5. 에이전트 실행 (선택)

디바이스 연결 테스트가 필요한 경우:

```bash
# 에이전트 설정 파일 생성
cat > agent/config.json << EOF
{
  "serverUrl": "http://localhost:3000",
  "agentKey": "<서버에서 발급받은 에이전트 키>"
}
EOF

# 에이전트 실행
npm run dev:agent
```

---

## 에이전트 설치 (테스트 PC)

테스트할 디바이스가 USB로 연결된 PC에 에이전트를 설치합니다.

### 원클릭 설치 스크립트

```bash
# Ubuntu/Mac
curl -sSL http://<nas-url>/testfarm/installers/install-ubuntu.sh | bash

# Windows (PowerShell 관리자)
irm http://<nas-url>/testfarm/installers/install-windows.ps1 | iex
```

스크립트가 자동으로 수행하는 작업:
1. NAS에서 설정 파일 다운로드
2. Node.js 설치 확인
3. ADB 설치 (NAS 우선, 실패 시 공식 다운로드)
4. 에이전트 패키지 설치
5. 서버에 자동 등록 (agentKey 발급)
6. 시스템 서비스 등록 (자동 시작)

### 수동 설치

```bash
# 1. ADB 설치
sudo apt install adb  # Ubuntu
# brew install android-platform-tools  # Mac

# 2. 에이전트 설정
cd agent
cp config.example.json config.json
# config.json에 serverUrl과 agentKey 입력

# 3. 실행
npm install
npm start
```

---

## 사용 방법

### 1. 로그인

Google 또는 Microsoft 계정으로 OAuth 로그인합니다.

### 2. 대시보드

- 전체 컴퓨터 수, 연결 상태, 디바이스 수, 온라인/사용중 디바이스 현황
- 문제가 있으면 경고 배너 표시 (디스커넥트된 컴퓨터, 에러 디바이스)

### 3. 컴퓨터 관리

- 에이전트가 설치된 컴퓨터 목록 확인
- 연결 상태 실시간 모니터링
- Agent Key 확인/복사 (관리자)
- 컴퓨터 삭제 (관리자)

### 4. 디바이스 목록

- USB로 연결된 모든 디바이스 조회
- 모델명, 시리얼, Android 버전, 해상도, 배터리 정보
- 상태별 필터: Online / Offline / In Use / Error

### 5. 원격 조작

1. 디바이스 목록에서 "Connect" 클릭
2. ws-scrcpy 기반 실시간 화면 스트리밍
3. 터치 입력 (클릭/드래그)
4. 하드웨어 버튼 (Back, Home, Recent, Volume, Power)
5. 키보드 입력 지원

### 6. 세션 이력

- 모든 원격 세션 기록 (사용자, 디바이스, 시작/종료 시간)

### 7. 관리자 페이지

- 사용자 목록 및 역할 관리 (Admin / Tester / Viewer)

---

## 프로젝트 구조

```
TestFarm/
├── server/                         # NestJS 백엔드
│   └── src/
│       ├── domain/                 # 도메인 엔티티 + 레포지토리 인터페이스
│       ├── application/            # 유스케이스 (비즈니스 로직)
│       ├── infrastructure/         # DB, Auth, WebSocket 구현체
│       ├── presentation/           # 컨트롤러, 가드, 필터
│       └── modules/                # NestJS 모듈 (DI 바인딩)
├── client/                         # React + Vite 프론트엔드
│   └── src/
│       ├── components/             # UI 컴포넌트 (layout, auth, remote)
│       ├── pages/                  # 페이지 (Dashboard, Devices, Remote...)
│       ├── hooks/                  # 커스텀 훅 (useWebSocket, useDevices)
│       ├── services/               # API 클라이언트
│       └── store/                  # 상태 관리 (Zustand)
├── agent/                          # 에이전트 (PC에 설치)
│   └── src/
│       ├── services/               # ADB, scrcpy, 서버 연결
│       └── ws-scrcpy/              # 화면 캡처 + 입력 컨트롤러
├── shared/                         # 공유 타입/enum
│   └── src/
│       ├── types.ts                # 도메인 타입, WebSocket 프로토콜, DTO
│       └── enums.ts                # DeviceStatus, ComputerStatus, UserRole...
├── installers/                     # 원클릭 설치 스크립트
├── docker-compose.yml              # PostgreSQL 개발환경
└── package.json                    # npm workspaces 루트
```

---

## API 엔드포인트

| Method | Path | 설명 | 인증 |
|--------|------|------|------|
| `GET` | `/api/computers` | 컴퓨터 목록 | JWT |
| `GET` | `/api/computers/:id` | 컴퓨터 상세 + 디바이스 | JWT |
| `POST` | `/api/computers` | 컴퓨터 등록 | JWT (Admin) |
| `DELETE` | `/api/computers/:id` | 컴퓨터 삭제 | JWT (Admin) |
| `GET` | `/api/devices` | 전체 디바이스 목록 | JWT |
| `POST` | `/api/devices/:id/connect` | 원격 연결 시작 | JWT |
| `POST` | `/api/devices/sessions/:id/disconnect` | 원격 연결 종료 | JWT |
| `GET` | `/api/sessions` | 세션 이력 | JWT |
| `GET` | `/api/users` | 사용자 목록 | JWT (Admin) |
| `PATCH` | `/api/users/:id/role` | 사용자 역할 변경 | JWT (Admin) |
| `POST` | `/api/agents/register` | 에이전트 등록 | Registration Token |
| `GET` | `/api/version` | 앱 버전 | - |
| `GET` | `/auth/google` | Google OAuth 시작 | - |
| `GET` | `/auth/microsoft` | Microsoft OAuth 시작 | - |

---

## WebSocket 네임스페이스

### `/ws/agent` — 에이전트 ↔ 서버

에이전트(PC)와 중앙 서버 간 통신.

| Direction | Event | Payload | 설명 |
|-----------|-------|---------|------|
| Agent → Server | `AGENT_HELLO` | `{ agentKey, hostname, os }` | 에이전트 인증 |
| Server → Agent | `AUTH_OK` | `{ computerId }` | 인증 성공 |
| Agent → Server | `DEVICES_SYNC` | `{ devices: DeviceInfo[] }` | 디바이스 목록 동기화 |
| Agent → Server | `SCRCPY_READY` | `{ serial }` | scrcpy 스트림 준비됨 |
| Agent → Server | `SCRCPY_FRAME` | `{ serial, frame }` | 화면 프레임 전송 |
| Server → Agent | `START_SCRCPY` | `{ serial, requestId }` | scrcpy 시작 요청 |
| Server → Agent | `STOP_SCRCPY` | `{ serial }` | scrcpy 중지 요청 |
| Server → Agent | `SCRCPY_INPUT` | `{ serial, input }` | 사용자 입력 전달 |

### `/ws/scrcpy` — 클라이언트 ↔ 서버

웹 브라우저와 서버 간 원격 조작 통신.

| Direction | Event | Payload | 설명 |
|-----------|-------|---------|------|
| Client → Server | `scrcpy:start` | `{ sessionId, deviceId }` | 원격 세션 시작 |
| Server → Client | `scrcpy:ready` | `{ serial }` | 스트림 준비됨 |
| Server → Client | `scrcpy:frame` | `ArrayBuffer (PNG)` | 화면 프레임 |
| Client → Server | `scrcpy:input` | `{ type, x?, y?, ... }` | 터치/키 입력 |
| Server → Client | `scrcpy:error` | `{ message }` | 에러 |
| Server → Client | `scrcpy:stopped` | - | 스트림 종료 |

---

## 빌드

```bash
# 전체 빌드
npm run build

# 개별 빌드
npm run build:shared    # 공유 패키지
npm run build:server    # NestJS 서버
npm run build:client    # React 클라이언트
npm run build:agent     # 에이전트
```

## 역할 권한 (RBAC)

| 기능 | Admin | Tester | Viewer |
|------|-------|--------|--------|
| 대시보드 조회 | O | O | O |
| 디바이스 목록 | O | O | O |
| 원격 조작 | O | O | X |
| 컴퓨터 관리 | O | X | X |
| 사용자 관리 | O | X | X |
