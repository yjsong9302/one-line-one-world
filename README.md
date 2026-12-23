# 🌍 ONE LINE, ONE WORLD

> **전 세계가 한 장의 아이보리 종이 위에 잉크로 한 문장씩 적어 내려가는 조용한 아트북.**
> 서버 0, DB 0, 유료 API 0, 외부 CDN 0 — 순수 HTML / CSS / JavaScript 정적 사이트이며, 서체는 모두 셀프 호스팅(SIL OFL)입니다.

- 배포 예정 주소: https://yjsong9302.github.io/one-line-one-world/
- 저장소(예정): https://github.com/yjsong9302/one-line-one-world

---

## 1. 사이트 구성

| 경로 | 설명 |
| --- | --- |
| `index.html` | 메인 시트 — 오늘의 질문 folio(`No. 2026 · 12 · 23`), 7개 주제·언어·국가 필터, 정렬, 12단 유기적 캔버스, 작성/상세/신고 뷰 |
| `assets/style.css` | 아트북 에디토리얼 스타일시트 — `#F5F0E6` 아이보리 종이, 인라인 SVG 그레인·섬유, 잉크 `#1C1814`·페이드 `#6E655A`·옥스블러드 `#9E3A2F` 절제 포인트, 12단 캔버스/모바일 플로우, 작성 시트·상세 플레이트 |
| `assets/fonts/` | 셀프 호스팅 서체 — Instrument Serif, Cormorant Garamond(가변), Noto Serif CJK KR 서브셋(`OLOW Serif KR`), 모두 SIL OFL |
| `assets/config.js` | Supabase / AdSense 설정 (기본값 비어 있음 → 로컬 모드로 즉시 동작) |
| `assets/i18n.js` | UI + 7개 주제 + 오늘의 질문 번역 (`en` / `ko` / `ja` / `es`, 각 125키) |
| `assets/seed.js` | 시작 문장 50개 (EN·KO·JA·ES·FR·DE × 7개 주제, `starter`로 명시 표시) |
| `assets/store.js` | **이중 모드 저장소** — 기본: 씨앗 문장 + `localStorage` / 라이브: Supabase REST. 검증·신고·쿨다운·번역 URL 포함 |
| `assets/card.js` | 공유용 PNG 플레이트 렌더러 — Story 9:16(1080×1920), Square 1:1(1080×1080), 순수 Canvas. 아이보리 그레인·이중 헤어라인 프레임·판권 번호/날짜·세리프 인용문·조용한 콜로폰 |
| `assets/app.js` | 메인 컨트롤러 — 12단 스카이라인 레이아웃, IntersectionObserver 스크롤 리빌(모션 최소화 존중), 필터/정렬, 모달, 공유, 번역 링크, 오늘의 질문(UTC 기준 전 세계 동일), 신고, 광고 슬롯 |
| `assets/favicon.svg` | 파비콘 |
| `assets/og-image.png` | Open Graph / Twitter 카드 이미지 (1200×630) |
| `about.html` | 소개 (영문 + 한국어 요약) |
| `privacy.html` | 개인정보처리방침 (영문 + 한국어 요약) |
| `terms.html` | 이용약관 (영문 + 한국어 요약) |
| `supabase/schema.sql` | 라이브 글로벌 벽용 Supabase 스키마 (테이블·트리거·뷰·RLS·권한) |
| `robots.txt` / `sitemap.xml` / `ads.txt` / `.nojekyll` | 검색·광고·GitHub Pages 설정 |
| `RESEARCH.md` | 경쟁 사이트·SEO 키워드·0원 글로벌 동기화 조사 메모 |

모든 내부 링크는 `./` 상대경로라 루트 도메인과 GitHub Pages 하위 경로(`/one-line-one-world/`)에서 동일하게 동작합니다.

---

## 2. 핵심 기능

- **오늘의 질문 (Daily Question):** UTC 날짜를 기준으로 전 세계 모든 방문자에게 같은 질문이 하루씩 돌아갑니다. 상단 folio(`TODAY'S QUESTION · No. 2026 · 12 · 23`)의 `Add your line →`를 누르면 그 주제가 미리 선택된 채 작성 시트가 열립니다.
- **한 문장 남기기 (가입 없음):** 종이 한 장을 그대로 펼친 듯한 전체 화면 작성 시트 — 주제 7택1 · 나라 · 작성 언어 · 잉크 빛 6택1 · `signed by`(닉네임, 선택, 기본 익명) · 최대 180자 · 실시간 글자 수 · `Leave on the paper →`.
- **감성 인터랙션:** 문장에 마우스를 올리거나 포커스하면 수줍게 나타나는 하트(`♡ 84`), `read`, `save card`(바로 Square PNG), 이탤릭 출처(`south korea · ko`). 터치 기기에서는 조용히 항상 보입니다. 문장 탭 → 상세 플레이트 / `Felt this` 하트 / 링크 공유·복사 / `Translate →`(Google 번역 새 탭, 비용 0) / Story·Square PNG 저장 / 신고.
- **공유 플레이트:** 아카이브 종이 질감·이중 헤어라인 프레임·`No. 041 · 2026.12.23` 판권·세리프 인용문·작성자/나라·하트 하나, 하단에 조용한 `ONE LINE, ONE WORLD`와 `yjsong9302.github.io/one-line-one-world`만 표기해 SNS 유입을 유도합니다. 모바일에서는 파일 공유 시트(인스타 스토리 저장에 유리)를 우선 시도하고, 데스크톱은 PNG 다운로드로 떨어집니다.
- **필터·정렬:** `All` + 7개 주제 텍스트 링크(활성 항목에만 밑줄), 언어(6개)·국가(현재 시트에 있는 나라 자동 생성)·정렬(최신 / 가장 많이 공감 / 우연한 만남) 인라인 드롭다운.
- **모더레이션:**
  - 180자 제한, 링크·도메인·이메일·전화번호 차단, 욕설/스팸(반복 문자·반복 단어) 필터
  - 작성 후 30초 쿨다운(로컬 강제 + Supabase 트리거에서도 강제)
  - 신고 사유 5종(`spam`, `harassment`, `hate`, `personal_info`, `other`)
  - **자동 숨김 3회:** 로컬 모드에서는 같은 기기에서 신고가 3회 쌓이면 숨겨지고(로컬 시뮬레이션), 라이브 모드에서는 서로 다른 방문자 3명이 신고하면 DB 트리거가 `hidden = true` 처리합니다.
  - 자살·자해 관련 표현이 감지되면 차단하지 않고 `findahelpline.com` 안내 문구를 조용히 띄웁니다.
- **다국어:** 상단 `EN | KO | JA | ES` 즉시 전환, `localStorage` 유지, `?lang=ko` URL도 존중. 쪽지 원문 언어를 바꿀 수는 없으며, `Translate →`가 Google 번역으로 이어 줍니다.
- **SEO:** `<html lang="en">` 기본, meta/OG/Twitter 카드, `hreflang` 4개 언어, JSON-LD `WebSite`, `robots.txt`, `sitemap.xml`, `about/privacy/terms`, `.nojekyll`.
- **AdSense 대비 (기본 숨김):** `.ad-slot`은 `config.js`에 `ADSENSE_CLIENT`·`ADSENSE_SLOT`을 넣기 전까지 `hidden` 상태입니다. 승인 후에도 종이를 방해하지 않는 조용한 여백 스타일로만 표시됩니다.

---

## 3. 0원 아키텍처 — 이중 모드 저장소 (`assets/store.js`)

### A) 기본 모드 (설정 0, 즉시 동작)
- `assets/seed.js`의 시작 문장 50개(EN/KO/JA/ES/FR/DE, 7개 주제)가 항상 벽에 깔립니다. 각 카드와 상세 모달에 `starter`/`시작 문장` 표시가 붙습니다.
- 새로 붙인 문장, 하트, 신고, 30초 쿨다운 타임스탬프는 브라우저 `localStorage` (`olow.v1.*`)에만 저장됩니다. 서버 전송은 전혀 없습니다.

### B) 라이브 글로벌 모드 (Supabase Free Tier, 0원 · 카드 등록 불필요)
`assets/config.js`의 `SUPABASE_URL`, `SUPABASE_ANON_KEY`를 채우면 즉시 켜집니다. `supabase/schema.sql`을 Supabase SQL Editor에서 한 번 실행하세요.

```js
// assets/config.js
window.OLOW_CONFIG = {
  SUPABASE_URL: 'https://xxxxxxxxxxxx.supabase.co',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiIs...',
  ...
};
```

- 문장 작성 → `POST /rest/v1/notes` (anon 키로 INSERT만 가능)
- 하트 → `POST /rest/v1/reactions` (방문자당 1회, UNIQUE)
- 신고 → `POST /rest/v1/reports` (방문자당 1회, 3회 누적 시 트리거가 자동 숨김)
- 벽 읽기 → `GET /rest/v1/notes_public` 뷰(하트 수·신고 수 포함, `visitor_id`는 노출하지 않음)
- `anon` 키는 원래 브라우저 공개용이며, 스키마가 **INSERT 전용 + 뷰 SELECT 전용**으로 잠가 두어 삭제·수정·`visitor_id` 열람이 불가능합니다.
- 시작 문장 50개는 라이브 모드에서도 클라이언트에서 항상 렌더링되므로, 라이브 벽이 비어 있어도 첫 방문자가 빈 벽을 보지 않습니다.

### 솔직한 무료 한도 (변동될 수 있으니 최신 약관 확인 필요)
- **Supabase Free Tier (일반적으로 알려진 범위):** 활성 프로젝트 2개, DB 약 500MB, 월 egress 약 5GB, 월간 활성 사용자 약 50,000명. 무료 한도 초과 시 과금 대신 프로젝트가 일시정지되며, 신용카드 등록이 필요 없습니다. 약 1주일 비활성 시 프로젝트가 일시정지될 수 있어, 트래픽이 생기면 Supabase 대시보드에서 복원하거나 주기적인 방문/쓰기로 활성 상태를 유지하세요. (한 줄이 수백 바이트라 500MB면 수십만 개의 문장을 저장할 수 있습니다.)
- **GitHub Pages (일반적으로 알려진 소프트 한도):** 게시 사이트 약 1GB, 월 약 100GB 대역폭, 시간당 약 10회 빌드. 정적 파일뿐이라 이 프로젝트 규모에서는 충분합니다.
- **Google Translate 링크:** 비용 0, API 키 불필요, CORS 없음. 단, 사용자가 `Translate →`를 누를 때만 해당 문장이 Google로 전달됩니다.
- **AdSense:** 승인 전에는 광고 미표시. 승인 후에도 정책상 보상형·팝업·과도한 배치 금지.

---

## 4. Supabase 라이브 모드 설정 (한국어 단계별)

1. https://supabase.com 에서 무료 계정을 만들고 **New project** → 이름(예: `one-line-one-world`), 비밀번호, 리전(가까운 곳: `Northeast Asia (Tokyo)` 또는 `Seoul`이 있으면 서울) 선택. **신용카드 입력 없음.**
2. 프로젝트가 준비되면 왼쪽 메뉴 **SQL Editor** → **New query** → 이 저장소의 `supabase/schema.sql` 전체를 붙여넣고 **Run**. 성공하면 `notes`, `reactions`, `reports`, 트리거 2개, 뷰 `notes_public`이 만들어집니다.
3. 왼쪽 메뉴 **Project Settings → API**에서
   - `Project URL` → `assets/config.js`의 `SUPABASE_URL`
   - `anon public` API key → `assets/config.js`의 `SUPABASE_ANON_KEY`
   에 붙여넣고 저장합니다. (`service_role` 키는 절대 브라우저·저장소에 넣지 마세요.)
4. 사이트를 다시 열면 하단 colophon의 작은 문구가 **“Live wall — notes from everyone, everywhere.”** 로 바뀝니다. 문장을 하나 붙이고, 시크릿 창에서도 보이는지 확인하세요.
5. (선택) SQL Editor에서 테스트 행을 지우려면: `delete from public.notes;`
6. 문제 해결:
   - 401/404 → URL·anon 키 오타 또는 `schema.sql` 미실행
   - 400 `cooldown` → 30초 쿨다운(정상)
   - 409 → 이미 누른 하트/이미 신고한 문장(정상)
   - 벽이 비어 보이면 → 시작 문장 50개는 항상 보이므로, 라이브 문장이 안 보이면 Project Settings의 API 키와 RLS 실행 여부를 확인하세요.

> `schema.sql`의 보안 요약: `anon`/`authenticated`는 세 테이블의 INSERT(특정 컬럼만)와 `notes_public` 뷰 SELECT만 가능합니다. UPDATE/DELETE 정책·권한은 없으며, 숨김 처리는 `SECURITY DEFINER` 트리거만 수행합니다. `visitor_id`는 무작위 익명 ID이며 어디에도 공개되지 않습니다.

### 초기 데이터를 라이브 DB에도 넣고 싶다면 (선택)
기본 시작 문장은 클라이언트에서 항상 보이므로 DB에 넣지 않아도 됩니다. 별도 홍보 문장을 DB에 고정하고 싶다면 SQL Editor에서 직접 INSERT 하세요(예: `insert into public.notes (theme, text, lang, country, nickname, color, visitor_id) values (6, '...', 'en', 'XX', '', 'ivory', 'v-seed-curator-01');`). 이때도 쿨다운 트리거가 적용됩니다.

---

## 5. 로컬에서 미리 보기

빌드 과정이 없습니다. 파일을 그대로 열어도 되고, `localStorage`·Canvas 저장까지 확인하려면 로컬 서버를 쓰세요.

```bash
cd sites/one-line-one-world
python3 -m http.server 8080
# 브라우저에서 http://localhost:8080/ 열기
```

로컬 데이터 초기화(브라우저 콘솔):

```js
OLOW.Store.resetAll(); location.reload();
```

---

## 6. 배포 (GitHub Pages)

```bash
cd sites/one-line-one-world
git push -u origin main
```

1. GitHub에서 **빈 public 저장소 `one-line-one-world`** 를 먼저 만듭니다. (Pickle의 GitHub App 토큰은 저장소 생성·Pages API 권한이 없어, 저장소 생성과 Pages 최초 활성화는 사용자가 직접 해야 합니다.)
2. 위 push 후 저장소 **Settings → Pages → Build and deployment**에서 `Deploy from a branch` → `main` / `/ (root)` → **Save**.
3. 1~2분 뒤 https://yjsong9302.github.io/one-line-one-world/ 가 열립니다.

---

## 7. 광고·향후 수익화 메모

- **AdSense (선택):** 승인 후 `config.js`에 `ADSENSE_CLIENT`(예: `ca-pub-1234567890123456`)와 `ADSENSE_SLOT`을 넣고, `ads.txt`의 주석을 풀어 게시자 ID를 적으면 조용한 종이 메모 스타일의 광고 슬롯이 활성화됩니다. 승인 전에는 완전히 숨겨져 있습니다.
- **향후 수익화 아이디어 (트래픽이 커졌을 때만, 조용하게):** 벽의 분위기를 해치지 않는 선택형 테마 팩 — 예: `Polaroid`, `Night Sky`, `Vintage Air Mail` — 을 작은 유료 다운로드(또는 Gumroad/lemonsqueezy 등 무료로 시작 가능한 판매 연결)로 제공. 핵심 기능(읽기·한 문장 남기기·공유·번역)은 영원히 무료로 유지하는 것을 권장합니다.

---

## 8. 검증 내역 (2026-12-23)

- 모든 JS 6개 파일 **esprima 4.0.1 파싱 OK**
- Chromium(Playwright) 자동 점검:
  - 데스크톱 1440/1280, 태블릿 1024/768, 모바일 390/320 — 가로 넘침 없음, 콘솔/페이지 에러 0
  - 시작 문장 50개 렌더(7개 주제 × 6개 언어), 7개 주제 필터, 독일어 7개, 한국어 10개 등 필터·정렬(최신/공감/랜덤) 확인
  - EN/KO/JA/ES 전환·`?lang=ko` 새로고침 유지·`<title>`/문구 갱신 확인
  - 작성 모달: URL/짧은 글 실패 안내, 정상 등록, `localStorage` 저장, 30초 쿨다운 안내 확인
  - 하트 증가, 상세 모달, Google 번역 링크(`?sl=auto&tl=ja&text=...`), 링크 해시 딥링크(`#note-s01`) 확인
  - 신고 3회 → 자동 숨김 및 목록에서 제거 확인
  - Story/Square PNG 다운로드 성공, 한글/영문 줄바꿈·폰트 렌더 확인 (카드 크기 1080×1920 / 1080×1080)
  - i18n 4개 언어 각 125키 완전 일치, `data-i18n` 누락 0, 내부 링크·에셋 누락 0
- **2026-12-23 아트북 전면 재설계(2차) 검증:** 79개 자동 점검 통과 — 12단 스카이라인 캔버스(1440/1024)·모바일 플로우(768/390), `prefers-reduced-motion`, 작성→`just-pinned`→30초 쿨다운, 벽/상세 하트, `read`/`save card`/키보드 Enter·Escape, 신고, `#note-…` 딥링크, Story/Square 다운로드(1080×1920 / 1080×1080), Supabase 모의 라이브 모드(`notes_public` 렌더), 콘솔 에러 0
- 참고: Supabase 라이브 경로는 실제 프로젝트 없이 **모의 REST 응답(Playwright route mock)** 으로 확인했습니다. `GET notes_public` → 시작 문장 50 + 라이브 2개 = 52개 렌더, `POST reactions`(하트 7→8), `POST notes`(새 문장 최상단 등록), `POST reports`(숨김 처리 후 목록 제거)와 각 요청의 `apikey`/`Authorization`/`Prefer: return=minimal` 헤더·본문 컬럼이 `schema.sql`의 권한과 일치함을 확인했습니다. 실제 프로젝트를 연결한 뒤에는 위 3번 문장 테스트와 시크릿 창 교차 확인을 권장합니다.
