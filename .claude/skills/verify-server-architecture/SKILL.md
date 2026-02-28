---
name: verify-server-architecture
description: NestJS Clean Architecture 계층 정합성 검증 (엔티티-레포-유스케이스-컨트롤러-모듈 와이어링). 서버 코드 추가/수정 후 사용.
---

# 서버 아키텍처 검증

## Purpose

1. **계층 정합성** — 도메인 엔티티마다 레포지토리 인터페이스, TypeORM 구현체, ORM 엔티티가 존재하는지
2. **모듈 와이어링** — 모든 컨트롤러, 유스케이스, 레포지토리가 NestJS 모듈에 등록되어 있는지
3. **컨트롤러 패턴** — Guard, Decorator, 응답 형식(`{ data }`)이 일관적인지
4. **네이밍 규칙** — 파일명이 `*.entity.ts`, `*.usecase.ts`, `typeorm-*.repository.ts` 등 규칙을 따르는지
5. **공유 타입 사용** — enum/타입이 `@testfarm/shared`에서 import 되는지

## When to Run

- 새 도메인 엔티티, 유스케이스, 컨트롤러를 추가한 후
- 서버 모듈 구조를 변경한 후
- 레포지토리 인터페이스나 구현체를 수정한 후
- PR 전 서버 아키텍처 일관성 검증 시

## Related Files

| File | Purpose |
|------|---------|
| `server/src/domain/entities/*.entity.ts` | 도메인 엔티티 (비즈니스 규칙) |
| `server/src/domain/repositories/*.repository.ts` | 레포지토리 인터페이스 + Symbol 토큰 |
| `server/src/infrastructure/database/typeorm-entities/*.orm-entity.ts` | TypeORM ORM 엔티티 |
| `server/src/infrastructure/database/repositories/typeorm-*.repository.ts` | 레포지토리 구현체 |
| `server/src/application/usecases/**/*.usecase.ts` | 유스케이스 (비즈니스 로직) |
| `server/src/presentation/controllers/*.controller.ts` | REST API 컨트롤러 |
| `server/src/modules/*/**.module.ts` | NestJS 모듈 (와이어링) |
| `server/src/app.module.ts` | 루트 모듈 |
| `server/src/presentation/guards/*.guard.ts` | 인증/인가 가드 |
| `server/src/presentation/decorators/*.decorator.ts` | 커스텀 데코레이터 |

## Workflow

### Step 1: 계층 정합성 검증 (Entity-Repository Alignment)

**검사:** 모든 도메인 엔티티에 대해 대응하는 파일이 존재하는지 확인.

```bash
# 도메인 엔티티 목록 추출
ls server/src/domain/entities/*.entity.ts 2>/dev/null | sed 's|.*/||;s|\.entity\.ts||'
```

각 엔티티 이름(예: `computer`)에 대해 다음 4개 파일이 존재해야 합니다:

1. `server/src/domain/entities/{name}.entity.ts` — 도메인 엔티티
2. `server/src/domain/repositories/{name}.repository.ts` — 레포지토리 인터페이스
3. `server/src/infrastructure/database/typeorm-entities/{name}.orm-entity.ts` — ORM 엔티티
4. `server/src/infrastructure/database/repositories/typeorm-{name}.repository.ts` — 레포지토리 구현체

```bash
for name in $(ls server/src/domain/entities/*.entity.ts 2>/dev/null | sed 's|.*/||;s|\.entity\.ts||'); do
  echo "=== $name ==="
  ls server/src/domain/repositories/${name}.repository.ts 2>/dev/null || echo "MISSING: repository interface"
  ls server/src/infrastructure/database/typeorm-entities/${name}.orm-entity.ts 2>/dev/null || echo "MISSING: ORM entity"
  ls server/src/infrastructure/database/repositories/typeorm-${name}.repository.ts 2>/dev/null || echo "MISSING: repository implementation"
done
```

**PASS:** 모든 엔티티에 대해 4개 파일 모두 존재.
**FAIL:** 하나라도 MISSING이면 해당 파일 생성 필요.

### Step 2: Symbol 토큰 검증

**검사:** 모든 레포지토리 인터페이스 파일이 `Symbol()` 기반 DI 토큰을 export 하는지.

```bash
for file in server/src/domain/repositories/*.repository.ts; do
  name=$(basename "$file" .repository.ts | tr '[:lower:]' '[:upper:]' | tr '-' '_')
  grep -l "Symbol(" "$file" > /dev/null 2>&1 || echo "MISSING Symbol token in $file"
  grep -l "${name}_REPOSITORY" "$file" > /dev/null 2>&1 || echo "MISSING ${name}_REPOSITORY export in $file"
done
```

**PASS:** 모든 레포지토리 인터페이스에 `export const {NAME}_REPOSITORY = Symbol(...)` 존재.
**FAIL:** Symbol 토큰 누락 시 추가 필요.

### Step 3: 유스케이스 패턴 검증

**검사:** 모든 유스케이스가 `@Injectable()` 데코레이터와 `execute()` 메서드를 가지는지.

```bash
for file in $(find server/src/application/usecases -name "*.usecase.ts" 2>/dev/null); do
  has_injectable=$(grep -c "@Injectable()" "$file")
  has_execute=$(grep -c "async execute" "$file")
  if [ "$has_injectable" -eq 0 ]; then echo "MISSING @Injectable() in $file"; fi
  if [ "$has_execute" -eq 0 ]; then echo "MISSING execute() method in $file"; fi
done
```

**PASS:** 모든 유스케이스에 `@Injectable()`과 `async execute()` 존재.
**FAIL:** 누락 시 해당 패턴 추가 필요.

### Step 4: 컨트롤러 가드 검증

**검사:** 보호된 컨트롤러가 `@UseGuards(JwtAuthGuard)` 를 사용하는지.

```bash
for file in server/src/presentation/controllers/*.controller.ts; do
  basename_file=$(basename "$file")
  # version.controller.ts와 agent-register.controller.ts는 면제
  if [ "$basename_file" = "version.controller.ts" ] || [ "$basename_file" = "agent-register.controller.ts" ]; then
    continue
  fi
  has_guard=$(grep -c "UseGuards" "$file")
  if [ "$has_guard" -eq 0 ]; then echo "MISSING @UseGuards in $file"; fi
done
```

**PASS:** 보호 대상 컨트롤러 모두 `@UseGuards` 사용.
**FAIL:** 누락 시 `@UseGuards(JwtAuthGuard, RolesGuard)` 추가 필요.

### Step 5: 모듈 와이어링 검증

**검사:** 모든 컨트롤러와 유스케이스가 어떤 모듈의 `controllers` 또는 `providers`에 등록되어 있는지.

```bash
# 모든 모듈 파일의 내용을 합침
ALL_MODULES=$(cat server/src/modules/*/*.module.ts server/src/app.module.ts 2>/dev/null)

# 컨트롤러 등록 확인
for file in server/src/presentation/controllers/*.controller.ts; do
  class_name=$(grep -oP 'export class \K\w+' "$file")
  if [ -n "$class_name" ]; then
    echo "$ALL_MODULES" | grep -q "$class_name" || echo "UNREGISTERED controller: $class_name ($file)"
  fi
done

# 유스케이스 등록 확인
for file in $(find server/src/application/usecases -name "*.usecase.ts" 2>/dev/null); do
  class_name=$(grep -oP 'export class \K\w+' "$file")
  if [ -n "$class_name" ]; then
    echo "$ALL_MODULES" | grep -q "$class_name" || echo "UNREGISTERED usecase: $class_name ($file)"
  fi
done
```

**PASS:** 모든 컨트롤러와 유스케이스가 모듈에 등록됨.
**FAIL:** 미등록 시 해당 모듈의 `controllers` 또는 `providers`에 추가 필요.

### Step 6: AppModule 임포트 검증

**검사:** 모든 피쳐 모듈이 `app.module.ts`의 `imports`에 포함되어 있는지.

```bash
APP_MODULE=$(cat server/src/app.module.ts)
for file in server/src/modules/*/*.module.ts; do
  class_name=$(grep -oP 'export class \K\w+' "$file")
  if [ -n "$class_name" ]; then
    echo "$APP_MODULE" | grep -q "$class_name" || echo "UNREGISTERED module: $class_name ($file)"
  fi
done
```

**PASS:** 모든 피쳐 모듈이 AppModule에 import 됨.
**FAIL:** 누락 시 `app.module.ts`의 `imports`에 추가 필요.

### Step 7: 응답 형식 검증

**검사:** 컨트롤러의 GET 엔드포인트가 `{ data: ... }` 형식으로 응답하는지.

```bash
for file in server/src/presentation/controllers/*.controller.ts; do
  basename_file=$(basename "$file")
  # version.controller.ts는 면제
  if [ "$basename_file" = "version.controller.ts" ] || [ "$basename_file" = "agent-register.controller.ts" ]; then
    continue
  fi
  # return 문에서 { data: 패턴 확인 (GET/POST 메서드)
  returns_without_data=$(grep -n "return " "$file" | grep -v "data:" | grep -v "HttpStatus" | grep -v "//")
  if [ -n "$returns_without_data" ]; then
    echo "WARNING: Non-standard response format in $file:"
    echo "$returns_without_data"
  fi
done
```

**PASS:** 모든 응답이 `{ data: ... }` 형식.
**FAIL:** 비표준 응답 발견 시 `{ data: result }` 형식으로 수정.

### Step 8: @testfarm/shared import 검증

**검사:** 서버 코드에서 enum/타입을 로컬 정의 대신 `@testfarm/shared`에서 import 하는지.

```bash
# shared에 정의된 enum 목록
SHARED_ENUMS="DeviceStatus|ComputerStatus|UserRole|SessionStatus|AuthProvider"

# 서버에서 이 enum들이 로컬 정의되어 있지 않은지 확인
grep -rn "enum \(${SHARED_ENUMS}\)" server/src/ 2>/dev/null && echo "FAIL: Enum locally defined instead of imported from @testfarm/shared"

# 서버에서 이 enum들이 @testfarm/shared에서 import 되는지 확인
grep -rn "from '@testfarm/shared'" server/src/ --include="*.ts" | head -5
```

**PASS:** 모든 enum이 `@testfarm/shared`에서 import 되고 로컬 정의 없음.
**FAIL:** 로컬 정의된 enum 발견 시 `@testfarm/shared` import로 교체.

## Output Format

```markdown
## 서버 아키텍처 검증 결과

| 검사 | 상태 | 상세 |
|------|------|------|
| 계층 정합성 | PASS/FAIL | 엔티티 N개, 모두 4개 파일 존재 |
| Symbol 토큰 | PASS/FAIL | 레포지토리 N개, 모두 Symbol export |
| 유스케이스 패턴 | PASS/FAIL | N개 유스케이스, @Injectable + execute |
| 컨트롤러 가드 | PASS/FAIL | N개 보호 컨트롤러, UseGuards 적용 |
| 모듈 와이어링 | PASS/FAIL | 컨트롤러 N개 + 유스케이스 M개 등록 |
| AppModule 임포트 | PASS/FAIL | 피쳐 모듈 N개 임포트 |
| 응답 형식 | PASS/FAIL | { data: ... } 형식 |
| shared import | PASS/FAIL | enum 로컬 정의 없음 |
```

## Exceptions

1. **`version.controller.ts`** — 인증 없이 버전 정보만 반환하므로 Guard 면제, 응답 형식도 면제
2. **`agent-register.controller.ts`** — Registration Token 기반 인증을 사용하므로 JWT Guard 면제
3. **`auth.controller.ts`** — OAuth 콜백 엔드포인트는 JWT 인증 전 단계이므로 일부 메서드에 Guard 없을 수 있음
4. **WebSocket Gateway 파일** (`*.gateway.ts`) — 컨트롤러가 아닌 WebSocket이므로 컨트롤러 패턴 검사 면제
