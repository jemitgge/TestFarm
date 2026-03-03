# TestFarm - 원격 디바이스 테스트팜

USB로 연결된 모바일 디바이스를 웹 브라우저에서 원격으로 조작할 수 있는 테스트팜 시스템입니다.

## 시스템 구조

```
┌──────────────────────────────────────────────────┐
│              TestFarm Server (Docker)              │
│   NestJS + PostgreSQL + React(Vite)               │
│   - 대시보드 UI (디바이스/컴퓨터 현황)               │
│   - OAuth 인증 (Google / Microsoft / Dev Login)   │
│   - WebSocket 기반 에이전트 통신                    │
│   - ws-scrcpy 스트림 프록시                         │
│   - 액션 시퀀스 녹화/재생                            │
│   - APK 원격 설치                                   │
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
| 컨테이너 | Docker + Docker Compose |

---

## 빠른 시작

### 사전 요구사항

- Docker & Docker Compose
- (에이전트용) Windows PC + USB 디바이스

### 방법 1: Docker Compose (배포용)

```bash
cd TestFarm
docker compose up -d
```

서비스 구성:

| 서비스 | 포트 (호스트) | 설명 |
|--------|--------------|------|
| postgres | 5431 | PostgreSQL 16 |
| testfarm-app | 3001 | NestJS + React (정적 파일 서빙) |
| pgadmin | 5050 | DB 관리 도구 (선택, `--profile tools`) |

브라우저에서 `http://<서버IP>:3001`로 접속합니다.

### 방법 2: Docker Compose (개발용)

```bash
cd TestFarm
docker compose -f docker-compose.dev.yml up -d
```

서비스 구성:

| 서비스 | 포트 (호스트) | 포트 (컨테이너) | 설명 |
|--------|--------------|----------------|------|
| postgres | 5431 | 5432 | PostgreSQL 16 |
| testfarm-dev | 14001 | 3001 | NestJS 서버 (Hot Reload) |
| testfarm-dev | 14002 | 3002 | Vite 클라이언트 (HMR) |

- 클라이언트: `http://<서버IP>:14002`
- 서버 API: `http://<서버IP>:14001`
- 소스 코드가 컨테이너에 마운트되어 수정 즉시 반영

### 방법 3: 로컬 개발

```bash
cd TestFarm
npm install

# PostgreSQL 실행 (docker-compose.yml에서 DB만 사용)
docker compose up -d postgres

# 공유 패키지 빌드 후 서버+클라이언트 동시 실행
npm run build:shared
npm run dev
```

- 클라이언트: `http://localhost:3002`
- 서버 API: `http://localhost:3001`

### 환경 변수 (server/.env)

docker-compose에 기본값이 포함되어 있습니다. 커스텀 설정이 필요하면:

| 변수 | 기본값 | 설명 |
|------|--------|------|
| `PORT` | `3001` | 서버 포트 |
| `NODE_ENV` | `development` | 환경 (production/development) |
| `SERVE_STATIC` | `true` | 클라이언트 정적 파일 서빙 (배포용) |
| `DB_HOST` | `postgres` | PostgreSQL 호스트 |
| `DB_PORT` | `5432` | PostgreSQL 포트 |
| `DB_USERNAME` | `testfarm` | DB 사용자명 |
| `DB_PASSWORD` | `testfarm_dev` | DB 비밀번호 |
| `DB_DATABASE` | `testfarm` | DB 이름 |
| `DB_SYNC` | `true` | TypeORM 자동 동기화 |
| `JWT_SECRET` | - | JWT 서명 키 |
| `JWT_EXPIRES_IN` | `7d` | JWT 만료 기간 |
| `GOOGLE_CLIENT_ID` | - | Google OAuth 클라이언트 ID |
| `GOOGLE_CLIENT_SECRET` | - | Google OAuth 시크릿 |
| `MS_CLIENT_ID` | - | Microsoft OAuth 클라이언트 ID |
| `MS_CLIENT_SECRET` | - | Microsoft OAuth 시크릿 |
| `REGISTRATION_TOKEN` | - | 에이전트 등록 토큰 |
| `CLIENT_URL` | `*` | 허용 클라이언트 URL |

---

## 에이전트 설치 (Windows PC)

테스트할 디바이스가 USB로 연결된 Windows PC에 에이전트를 설치합니다.

### 1단계: 패키징

서버 측에서 에이전트 패키지를 생성합니다:

```bash
cd TestFarm
npm run package:agent
```

출력: `dist/testfarm-agent/` 폴더

```
dist/testfarm-agent/
├── dist/                          # 컴파일된 에이전트
├── shared/                        # 공유 타입
├── package.json                   # 독립 실행용
├── agent-config.json.example      # 설정 예시
├── install.ps1                    # Windows 설치 스크립트
└── uninstall.ps1                  # Windows 제거 스크립트
```

### 2단계: 설정

1. `dist/testfarm-agent/` 폴더를 Windows PC에 복사
2. `agent-config.json.example` → `agent-config.json` 으로 복사
3. 내용 수정:

```json
{
  "serverUrl": "http://192.168.1.2:3001",
  "registrationToken": "tf_reg_dev_token_change_in_production"
}
```

- `serverUrl`: TestFarm 서버 주소 (Docker 배포 시 포트 3001, 개발 시 14001)
- `registrationToken`: 서버의 `REGISTRATION_TOKEN` 환경 변수 값

### 3단계: 설치 실행

PowerShell 관리자 권한으로 실행:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force
.\install.ps1
```

스크립트가 자동으로 수행하는 작업:

1. `agent-config.json`에서 서버 정보 읽기 (없으면 직접 입력)
2. Node.js 설치 확인/설치
3. ADB 설치 (실행 폴더 내 `platform-tools/`)
4. npm 의존성 설치
5. 서버에 에이전트 등록 (agentKey 발급)
6. `agent-config.json`에 등록 정보 저장
7. Windows 작업 스케줄러 등록 (부팅 시 자동 시작)

모든 파일은 **실행 폴더 기준**으로 설치됩니다.

### 수동 실행 (설치 스크립트 없이)

```bash
cd testfarm-agent
npm install --omit=dev
node dist/index.js
```

`agent-config.json`에 `serverUrl`과 `registrationToken`만 있으면 첫 실행 시 자동 등록됩니다.

### Config 경로 탐색 순서

에이전트는 다음 순서로 `agent-config.json`을 찾습니다:

1. `TESTFARM_CONFIG_DIR` 환경 변수 (설치 스크립트가 설정)
2. 현재 작업 디렉토리 (`process.cwd()`)
3. `~/.testfarm/` (홈 디렉토리)

---

## 사용 방법

### 1. 로그인

Google, Microsoft 계정으로 OAuth 로그인 또는 Dev Login (개발 환경).

### 2. 대시보드

- 전체 컴퓨터 수, 연결 상태, 디바이스 수, 온라인/사용중 현황
- 문제 발생 시 경고 배너 (디스커넥트된 컴퓨터, 에러 디바이스)

### 3. 디바이스 목록

- USB로 연결된 모든 디바이스 조회
- 모델명, 시리얼, Android 버전, 해상도, 배터리 정보
- 상태별 필터: Online / Offline / In Use / Error

### 4. 디바이스 상세

- 디바이스 메타데이터 (별칭, 태그 등) 관리
- 세션 이력 조회

### 5. 원격 조작

1. 디바이스 목록에서 "Connect" 클릭
2. ws-scrcpy 기반 실시간 화면 스트리밍
3. 터치 입력 (클릭/드래그/스와이프)
4. 하드웨어 버튼 (Back, Home, Recent, Volume, Power)
5. 키보드 입력 지원

### 6. 액션 시퀀스 (녹화/재생)

1. 원격 조작 중 녹화 시작 → 터치/키 입력 기록
2. 저장된 시퀀스를 다른 디바이스에서 재생
3. 반복 테스트 자동화에 활용

### 7. APK 원격 설치

1. 원격 조작 화면에서 APK 파일 업로드
2. 서버 → 에이전트 → 디바이스로 바이너리 전송
3. 설치 진행 상태 실시간 표시

### 8. 관리자 페이지

- 사용자 목록 및 역할 관리 (Admin / Tester / Viewer)

---

## 프로젝트 구조

```
TestFarm/
├── server/                         # NestJS 백엔드
│   └── src/
│       ├── domain/                 # 엔티티 + 레포지토리 인터페이스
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
├── agent/                          # 에이전트 (Windows PC에 설치)
│   └── src/
│       ├── services/               # ADB, scrcpy, 서버 연결, APK 설치, 재생
│       └── ws-scrcpy/              # 화면 캡처 + 입력 컨트롤러
├── shared/                         # 공유 타입/enum
│   └── src/
│       ├── types.ts                # 도메인 타입, WebSocket 프로토콜, DTO
│       └── enums.ts                # DeviceStatus, ComputerStatus, UserRole...
├── installers/                     # 원클릭 설치 스크립트
├── scripts/                        # 빌드/패키징 스크립트
├── Dockerfile                      # 배포용 Docker 이미지
├── docker-compose.yml              # 배포 환경 (Postgres + App)
├── docker-compose.dev.yml          # 개발 환경 (Postgres + Dev Server)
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
| `GET` | `/api/devices/:id` | 디바이스 상세 | JWT |
| `PATCH` | `/api/devices/:id/metadata` | 디바이스 메타데이터 수정 | JWT |
| `POST` | `/api/devices/:id/connect` | 원격 연결 시작 | JWT |
| `POST` | `/api/devices/sessions/:id/disconnect` | 원격 연결 종료 | JWT |
| `GET` | `/api/sessions` | 세션 이력 | JWT |
| `GET` | `/api/action-sequences` | 액션 시퀀스 목록 | JWT |
| `GET` | `/api/action-sequences/:id` | 액션 시퀀스 상세 | JWT |
| `POST` | `/api/action-sequences` | 액션 시퀀스 저장 | JWT |
| `PATCH` | `/api/action-sequences/:id` | 액션 시퀀스 수정 | JWT |
| `DELETE` | `/api/action-sequences/:id` | 액션 시퀀스 삭제 | JWT |
| `GET` | `/api/users` | 사용자 목록 | JWT (Admin) |
| `PATCH` | `/api/users/:id/role` | 사용자 역할 변경 | JWT (Admin) |
| `POST` | `/api/agents/register` | 에이전트 등록 | Registration Token |
| `GET` | `/api/health` | 서버 상태 | - |
| `GET` | `/api/version` | 앱 버전 | - |
| `GET` | `/auth/google` | Google OAuth | - |
| `GET` | `/auth/microsoft` | Microsoft OAuth | - |
| `GET` | `/auth/dev-login` | 개발용 로그인 | - |

---

## WebSocket 네임스페이스

### `/ws/agent` — 에이전트 ↔ 서버

| Direction | Event | Payload | 설명 |
|-----------|-------|---------|------|
| Agent → Server | `AGENT_HELLO` | `{ agentKey, hostname, os }` | 에이전트 인증 |
| Server → Agent | `AUTH_OK` | `{ computerId }` | 인증 성공 |
| Agent → Server | `DEVICES_SYNC` | `{ devices: DeviceInfo[] }` | 디바이스 목록 동기화 |
| Agent → Server | `DEVICE_CONNECTED` | `DeviceInfo` | 디바이스 연결 |
| Agent → Server | `DEVICE_DISCONNECTED` | `{ serial }` | 디바이스 해제 |
| Agent → Server | `SCRCPY_READY` | `{ serial }` | scrcpy 준비됨 |
| Server → Agent | `START_SCRCPY` | `{ serial, requestId }` | scrcpy 시작 |
| Server → Agent | `STOP_SCRCPY` | `{ serial }` | scrcpy 중지 |
| Server → Agent | `SCRCPY_INPUT` | `{ serial, input }` | 사용자 입력 전달 |

### `/ws/scrcpy` — 클라이언트 ↔ 서버

| Direction | Event | Payload | 설명 |
|-----------|-------|---------|------|
| Client → Server | `scrcpy:start` | `{ sessionId, deviceId }` | 원격 세션 시작 |
| Server → Client | `scrcpy:ready` | `{ serial }` | 스트림 준비됨 |
| Server → Client | `scrcpy:frame` | `ArrayBuffer` | 화면 프레임 |
| Client → Server | `scrcpy:input` | `{ type, x?, y?, ... }` | 터치/키 입력 |
| Client → Server | `scrcpy:apk-install` | `{ serial, data }` | APK 설치 요청 |
| Server → Client | `scrcpy:apk-install-result` | `{ serial, status, message }` | APK 설치 결과 |
| Client → Server | `scrcpy:playback-start` | `{ serial, actions[] }` | 액션 재생 시작 |
| Server → Client | `scrcpy:playback-progress` | `{ current, total }` | 재생 진행률 |
| Server → Client | `scrcpy:playback-complete` | `{ serial }` | 재생 완료 |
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

# 에이전트 패키징 (dist/testfarm-agent/ 생성)
npm run package:agent
```

## 역할 권한 (RBAC)

| 기능 | Admin | Tester | Viewer |
|------|-------|--------|--------|
| 대시보드 조회 | O | O | O |
| 디바이스 목록 | O | O | O |
| 원격 조작 | O | O | X |
| APK 설치 | O | O | X |
| 액션 시퀀스 관리 | O | O | X |
| 컴퓨터 관리 | O | X | X |
| 사용자 관리 | O | X | X |
