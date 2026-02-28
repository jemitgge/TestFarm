# TestFarm 검증 스킬 사용 가이드

## 개요

TestFarm 프로젝트에는 코드 품질을 자동 검증하는 4개의 스킬이 등록되어 있습니다.

| 스킬 | 용도 | 실행 명령 |
|------|------|----------|
| `verify-server-architecture` | 서버 Clean Architecture 규칙 검증 | `/verify-server-architecture` |
| `verify-client-patterns` | 클라이언트 React 패턴 검증 | `/verify-client-patterns` |
| `verify-implementation` | 위 스킬 전체를 한번에 실행 | `/verify-implementation` |
| `manage-skills` | 스킬 자체를 관리 (추가/수정/삭제) | `/manage-skills` |

---

## 1. 통합 검증 실행 (`/verify-implementation`)

**가장 자주 사용하는 명령입니다.** 등록된 모든 verify 스킬을 순차 실행합니다.

### 언제 실행?

- 새 기능을 구현한 후
- 커밋하기 전
- PR을 올리기 전
- "혹시 뭔가 빠뜨린 거 없나?" 싶을 때

### 실행 방법

Claude Code 채팅창에 입력:

```
/verify-implementation
```

### 실행 흐름

```
/verify-implementation 입력
    │
    ▼
1. 등록된 스킬 목록 확인
   - verify-server-architecture
   - verify-client-patterns
    │
    ▼
2. verify-server-architecture 실행 (8개 검사)
   ├─ 계층 정합성 (엔티티 ↔ 레포 ↔ ORM ↔ 구현체)
   ├─ Symbol 토큰
   ├─ 유스케이스 패턴 (@Injectable, execute)
   ├─ 컨트롤러 가드 (UseGuards)
   ├─ 모듈 와이어링 (controllers, providers)
   ├─ AppModule 임포트
   ├─ 응답 형식 ({ data: ... })
   └─ @testfarm/shared import
    │
    ▼
3. verify-client-patterns 실행 (7개 검사)
   ├─ 라우트 등록 (App.tsx)
   ├─ React import 금지
   ├─ 공유 타입 사용
   ├─ Default export
   ├─ API 서비스 사용
   ├─ 다크모드 지원
   └─ 네비게이션 정합성
    │
    ▼
4. 통합 보고서 출력
   ├─ 모두 PASS → "코드 리뷰 준비 완료"
   └─ 이슈 발견 → 수정 옵션 제시
       ├─ "전체 수정" (자동 적용)
       ├─ "개별 수정" (하나씩 확인)
       └─ "건너뛰기"
    │
    ▼
5. (수정 적용 시) 재검증 실행
```

### 출력 예시

```markdown
## 구현 검증 보고서

### 요약

| 검증 스킬                    | 상태     | 이슈 수 |
|------------------------------|----------|---------|
| verify-server-architecture   | PASS     | 0       |
| verify-client-patterns       | 1개 이슈 | 1       |

### 발견된 이슈

| # | 스킬                   | 파일                        | 문제                         | 수정 방법                          |
|---|------------------------|-----------------------------|------------------------------|------------------------------------|
| 1 | verify-client-patterns | client/src/pages/NewPage.tsx | App.tsx에 라우트 미등록        | App.tsx에 import + Route 추가      |
```

---

## 2. 서버 아키텍처 검증 (`/verify-server-architecture`)

서버 코드만 검증하고 싶을 때 개별 실행합니다.

### 언제 실행?

- 새 도메인 엔티티를 추가한 후
- 유스케이스나 컨트롤러를 수정한 후
- NestJS 모듈 구조를 변경한 후

### 실행 방법

```
/verify-server-architecture
```

### 검증 항목 상세

| # | 검사 | 확인 내용 | 예시 |
|---|------|----------|------|
| 1 | 계층 정합성 | 엔티티마다 4개 파일 존재 | `computer.entity.ts` → `computer.repository.ts` → `computer.orm-entity.ts` → `typeorm-computer.repository.ts` |
| 2 | Symbol 토큰 | 레포지토리 인터페이스에 `Symbol()` export | `export const COMPUTER_REPOSITORY = Symbol(...)` |
| 3 | 유스케이스 패턴 | `@Injectable()` + `async execute()` | 모든 `.usecase.ts` 파일 |
| 4 | 컨트롤러 가드 | 보호 컨트롤러에 `@UseGuards` | `version.controller.ts`, `agent-register.controller.ts` 면제 |
| 5 | 모듈 와이어링 | 컨트롤러/유스케이스가 모듈에 등록 | `providers: [ListComputersUseCase]` |
| 6 | AppModule | 피쳐 모듈이 루트에 import | `imports: [ComputerModule, ...]` |
| 7 | 응답 형식 | GET 엔드포인트가 `{ data }` 반환 | `return { data: computers }` |
| 8 | shared import | enum이 `@testfarm/shared`에서 import | 로컬 enum 정의 금지 |

### 새 엔티티 추가 시 체크리스트

새로운 도메인 개념(예: `Report`)을 추가한다면:

```
server/src/
├── domain/
│   ├── entities/report.entity.ts          ← 1. 도메인 엔티티
│   └── repositories/report.repository.ts  ← 2. 인터페이스 + Symbol
├── infrastructure/database/
│   ├── typeorm-entities/report.orm-entity.ts       ← 3. ORM 엔티티
│   └── repositories/typeorm-report.repository.ts   ← 4. 구현체
├── application/usecases/report/
│   └── list-reports.usecase.ts            ← 5. 유스케이스
├── presentation/controllers/
│   └── report.controller.ts               ← 6. 컨트롤러
└── modules/report/
    └── report.module.ts                   ← 7. 모듈 (위 모두 등록)
```

이 중 하나라도 빠지면 `/verify-server-architecture`가 잡아냅니다.

---

## 3. 클라이언트 패턴 검증 (`/verify-client-patterns`)

클라이언트 코드만 검증하고 싶을 때 개별 실행합니다.

### 언제 실행?

- 새 페이지를 추가한 후
- 컴포넌트 import를 변경한 후
- 라우트 구조를 수정한 후

### 실행 방법

```
/verify-client-patterns
```

### 검증 항목 상세

| # | 검사 | PASS 조건 | FAIL 예시 |
|---|------|----------|----------|
| 1 | 라우트 등록 | `pages/` 파일이 모두 `App.tsx`에 등록 | `NewPage.tsx` 생성했지만 Route 미추가 |
| 2 | React import | `main.tsx` 외 `import React` 없음 | `import React from 'react'` (불필요) |
| 3 | 공유 타입 | enum/타입이 `@testfarm/shared`에서 import | 페이지에 `enum DeviceStatus { ... }` 로컬 정의 |
| 4 | Default export | 모든 페이지가 `export default function` | `export function Page()` (default 누락) |
| 5 | API 서비스 | `fetch()` 직접 호출 없음 | `fetch('/api/...')` 대신 `api.get(...)` 사용 |
| 6 | 다크모드 | `bg-` 클래스에 `dark:` 변형 존재 | `bg-white` 만 있고 `dark:bg-gray-800` 없음 |
| 7 | 네비게이션 | 최상위 라우트가 Layout nav에 반영 | `/reports` 라우트는 있지만 사이드바에 없음 |

### 새 페이지 추가 시 체크리스트

새 페이지(예: `ReportsPage`)를 추가한다면:

```
1. client/src/pages/ReportsPage.tsx 생성
   - export default function ReportsPage() { ... }
   - import { ... } from '@testfarm/shared'
   - import { api } from '../services/api'
   - dark: 프리픽스로 다크모드 지원
   - import React 하지 않기

2. client/src/App.tsx 수정
   - import ReportsPage from './pages/ReportsPage'
   - <Route path="/reports" element={<ReportsPage />} />

3. client/src/components/layout/Layout.tsx 수정
   - navItems에 { path: '/reports', label: 'Reports', icon: ... } 추가
```

이 중 하나라도 빠지면 `/verify-client-patterns`가 잡아냅니다.

---

## 4. 스킬 관리 (`/manage-skills`)

검증 스킬 자체를 관리합니다. 코드베이스 구조가 바뀌었을 때 스킬도 함께 업데이트합니다.

### 언제 실행?

- 새로운 아키텍처 패턴을 도입한 후
- 프로젝트 구조를 크게 변경한 후
- 기존 검증에서 놓치는 패턴이 있다고 느낄 때

### 실행 방법

```
/manage-skills
```

### 실행 흐름

```
/manage-skills 입력
    │
    ▼
1. 세션 변경 파일 분석
    │
    ▼
2. 기존 스킬과 매핑
   - 어떤 스킬이 커버하는지
   - 커버 안 되는 파일은 무엇인지
    │
    ▼
3. 갭 분석
   - 누락된 검사 항목
   - 오래된 파일 참조
   - 새 패턴 미커버
    │
    ▼
4. 제안
   - 기존 스킬 UPDATE
   - 새 스킬 CREATE
   - 면제 (스킬 불필요)
    │
    ▼
5. 사용자 승인 후 적용
    │
    ▼
6. 연관 파일 자동 업데이트
   - manage-skills/SKILL.md
   - verify-implementation/SKILL.md
   - CLAUDE.md
```

---

## 추천 워크플로우

### 일반적인 개발 흐름

```
1. 기능 구현
    │
    ▼
2. /verify-implementation 실행
    │
    ├─ 모두 PASS → 커밋
    │
    └─ 이슈 발견 → 수정 → 재검증 → 커밋
```

### 대규모 구조 변경 시

```
1. 구조 변경 (새 엔티티, 모듈 등)
    │
    ▼
2. /verify-implementation 실행
    │
    ▼
3. /manage-skills 실행 (스킬이 새 구조를 커버하는지 확인)
    │
    ▼
4. 커밋
```

### 간단한 수정 시

```
- 서버만 수정 → /verify-server-architecture
- 클라이언트만 수정 → /verify-client-patterns
- 양쪽 모두 수정 → /verify-implementation
```

---

## 파일 구조

```
TestFarm/.claude/skills/
├── verify-server-architecture/
│   └── SKILL.md          # 서버 아키텍처 검증 규칙 (8개 검사)
├── verify-client-patterns/
│   └── SKILL.md          # 클라이언트 패턴 검증 규칙 (7개 검사)
├── verify-implementation/
│   └── SKILL.md          # 통합 검증 실행기 (위 2개를 순차 실행)
└── manage-skills/
    └── SKILL.md          # 스킬 관리자 (스킬 생성/수정/삭제)
```

각 SKILL.md 파일에 검사 규칙, 탐지 명령어, PASS/FAIL 기준, 예외사항이 모두 정의되어 있습니다.
스킬을 수정하고 싶다면 해당 SKILL.md 파일을 직접 편집하면 됩니다.
