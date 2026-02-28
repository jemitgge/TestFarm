---
name: verify-client-patterns
description: React 클라이언트 패턴 검증 (라우트 등록, shared 타입, React import 금지, 다크모드). 클라이언트 코드 추가/수정 후 사용.
---

# 클라이언트 패턴 검증

## Purpose

1. **라우트 등록** — 모든 페이지 컴포넌트가 `App.tsx` 라우터에 등록되어 있는지
2. **React import 금지** — `react-jsx` 모드에서 불필요한 `import React` 가 없는지
3. **공유 타입 사용** — 타입/enum이 `@testfarm/shared`에서 import 되는지 (로컬 중복 정의 없음)
4. **Default export** — 모든 페이지 컴포넌트가 `export default function` 패턴을 따르는지
5. **다크모드 지원** — 스타일링에 `dark:` 프리픽스가 적용되어 있는지

## When to Run

- 새 페이지나 컴포넌트를 추가한 후
- App.tsx 라우트를 수정한 후
- 클라이언트 타입 import를 변경한 후
- PR 전 클라이언트 일관성 검증 시

## Related Files

| File | Purpose |
|------|---------|
| `client/src/App.tsx` | 라우트 설정 |
| `client/src/pages/*.tsx` | 페이지 컴포넌트 |
| `client/src/components/**/*.tsx` | 재사용 컴포넌트 |
| `client/src/hooks/*.ts` | 커스텀 훅 |
| `client/src/services/api.ts` | API 클라이언트 |
| `client/src/store/auth.store.ts` | 인증 상태 관리 |
| `client/src/components/layout/Layout.tsx` | 레이아웃 + 네비게이션 |
| `client/tsconfig.json` | TypeScript 설정 (`jsx: react-jsx`) |

## Workflow

### Step 1: 라우트 등록 검증

**검사:** `client/src/pages/` 디렉토리의 모든 `.tsx` 파일이 `App.tsx`에서 import 되고 `<Route>` 에 등록되어 있는지.

```bash
# pages 디렉토리의 모든 페이지 컴포넌트
PAGES=$(ls client/src/pages/*.tsx 2>/dev/null | sed 's|.*/||;s|\.tsx||')

# App.tsx에서 import 확인
APP_CONTENT=$(cat client/src/App.tsx)

for page in $PAGES; do
  echo "$APP_CONTENT" | grep -q "$page" || echo "UNREGISTERED page: $page (not imported in App.tsx)"
done
```

**PASS:** 모든 페이지가 App.tsx에 import 되고 Route 등록됨.
**FAIL:** 미등록 페이지 발견 시 App.tsx에 import + Route 추가 필요.

### Step 2: React import 금지 검증

**검사:** `client/src/` 내 `.tsx` 파일에서 불필요한 `import React` 가 없는지. (`react-jsx` 모드에서는 React import 불필요)

```bash
# main.tsx는 ReactDOM을 위해 React import 필요하므로 면제
grep -rn "import React" client/src/ --include="*.tsx" | grep -v "main.tsx" | grep -v "node_modules"
```

**PASS:** `main.tsx` 외에 `import React` 없음.
**FAIL:** 불필요한 `import React` 발견 시 제거 필요.
- `import React from 'react'` → 삭제
- `import React, { useState } from 'react'` → `import { useState } from 'react'`

### Step 3: 공유 타입 import 검증

**검사:** 클라이언트 코드에서 `@testfarm/shared`에 정의된 enum/타입을 로컬에 중복 정의하지 않는지.

```bash
# shared에 정의된 enum 목록
SHARED_ENUMS="DeviceStatus|ComputerStatus|UserRole|SessionStatus|AuthProvider"

# 클라이언트에서 이 enum들이 로컬 정의되어 있지 않은지 확인
grep -rn "enum \(${SHARED_ENUMS}\)" client/src/ 2>/dev/null

# 클라이언트에서 이 타입/인터페이스가 로컬 정의되어 있지 않은지 확인
SHARED_TYPES="Computer|Device|User|Session|DeviceInfo"
grep -rn "interface \(${SHARED_TYPES}\) {" client/src/ --include="*.tsx" --include="*.ts" 2>/dev/null | grep -v "extends"
```

**PASS:** 모든 enum/타입이 `@testfarm/shared`에서 import, 로컬 중복 없음.
**FAIL:** 로컬 정의 발견 시 `import { Type } from '@testfarm/shared'` 로 교체.

**예외:** 페이지별로 확장 인터페이스(예: `SessionRow extends Session`)는 허용.

### Step 4: Default export 검증

**검사:** 모든 페이지 컴포넌트가 `export default function` 패턴을 사용하는지.

```bash
for file in client/src/pages/*.tsx; do
  has_default=$(grep -c "export default function" "$file")
  if [ "$has_default" -eq 0 ]; then
    echo "MISSING default export in $file"
  fi
done
```

**PASS:** 모든 페이지에 `export default function` 존재.
**FAIL:** 누락 시 컴포넌트를 default export 함수로 변경.

### Step 5: API 서비스 사용 검증

**검사:** 데이터를 fetch하는 페이지가 `../services/api`의 `api` 객체를 사용하는지 (fetch 직접 호출 금지).

```bash
# 직접 fetch 사용 검사 (api 서비스 대신)
grep -rn "fetch(" client/src/pages/ --include="*.tsx" 2>/dev/null | grep -v "// " | grep -v "api.ts"
```

**PASS:** 페이지에서 `fetch()` 직접 호출 없음.
**FAIL:** `fetch()` 직접 호출 발견 시 `api.get()` / `api.post()` 등으로 교체.

### Step 6: 다크모드 지원 검증

**검사:** 페이지/컴포넌트에 `bg-` 또는 `text-` 클래스가 있으면 대응하는 `dark:` 변형도 있는지.

```bash
# 다크모드 지원이 있는 파일 vs 없는 파일 비교
for file in client/src/pages/*.tsx client/src/components/**/*.tsx; do
  [ -f "$file" ] || continue
  has_bg=$(grep -c "bg-white\|bg-gray" "$file" 2>/dev/null)
  has_dark=$(grep -c "dark:" "$file" 2>/dev/null)
  if [ "$has_bg" -gt 0 ] && [ "$has_dark" -eq 0 ]; then
    echo "NO dark mode support in $file (has bg classes but no dark: prefix)"
  fi
done
```

**PASS:** bg 클래스가 있는 모든 파일에 `dark:` 변형 존재.
**FAIL:** `dark:` 누락 파일 발견 시 다크모드 클래스 추가 필요.

### Step 7: Layout 네비게이션 정합성

**검사:** App.tsx에 등록된 최상위 라우트가 Layout.tsx 네비게이션에도 반영되어 있는지.

```bash
# Layout.tsx에서 path 값 추출
LAYOUT_PATHS=$(grep -oP "path: '([^']+)'" client/src/components/layout/Layout.tsx | grep -oP "'[^']+'")

# App.tsx에서 Route path 추출 (ProtectedRoute 내부)
ROUTE_PATHS=$(grep -oP 'path="([^"]+)"' client/src/App.tsx | grep -oP '"[^"]+"')

echo "=== Layout nav paths ==="
echo "$LAYOUT_PATHS"
echo ""
echo "=== App.tsx route paths ==="
echo "$ROUTE_PATHS"
```

수동 확인: 최상위 탐색 라우트(Dashboard, Computers, Devices, Sessions)가 Layout nav에 있는지.
상세 페이지(`/computers/:id`, `/remote/:sessionId`)와 인증 페이지(`/login`, `/auth/callback`)는 nav에 없어도 됨.

**PASS:** 최상위 탐색 라우트가 모두 네비게이션에 있음.
**FAIL:** 누락된 라우트를 Layout navItems에 추가.

## Output Format

```markdown
## 클라이언트 패턴 검증 결과

| 검사 | 상태 | 상세 |
|------|------|------|
| 라우트 등록 | PASS/FAIL | 페이지 N개, 모두 App.tsx에 등록 |
| React import | PASS/FAIL | 불필요한 import React 없음 |
| 공유 타입 | PASS/FAIL | 로컬 enum/타입 중복 없음 |
| Default export | PASS/FAIL | 모든 페이지 default export |
| API 서비스 | PASS/FAIL | fetch 직접 호출 없음 |
| 다크모드 | PASS/FAIL | bg 클래스에 dark: 변형 존재 |
| 네비게이션 | PASS/FAIL | 최상위 라우트 nav에 반영 |
```

## Exceptions

1. **`main.tsx`** — `React.StrictMode`를 위해 `import React` 필요, React import 검사 면제
2. **상세/서브 페이지** (`/computers/:id`, `/remote/:sessionId`) — 최상위 네비게이션에 포함하지 않아도 됨
3. **`AuthCallbackPage`** — OAuth 콜백 전용이므로 네비게이션 미포함 정상
4. **확장 인터페이스** — `interface SessionRow extends Session` 같은 페이지별 확장 타입은 로컬 정의 허용
5. **`LoginPage`** — Layout 바깥에서 렌더링되므로 네비게이션 검사 면제
