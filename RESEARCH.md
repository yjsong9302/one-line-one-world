# RESEARCH — ONE LINE, ONE WORLD

조사일: 2026-12-23 · 웹 검색 2회(경쟁 사이트 / 익명 한 문장 벽 키워드) 기반 요약

---

## 1. 경쟁·유사 서비스 한눈에 보기

| 서비스 | 핵심 패턴 | 아쉬운 점 / 우리가 다르게 하는 것 |
| --- | --- | --- |
| **The Unsent Project** | 첫사랑에게 보내지 못한 익명 문자 아카이브. 받는 사람 이름·색을 골라 제출 | 첫사랑 전용 · 영문 중심 · 이름/색 기반 아카이브. 우리는 **7개 주제 + 오늘의 질문 + 언어 필터 + 종이 벽 비주얼** |
| **PostSecret** | 손편지 엽서로 비밀을 우편 제출, 큐레이션 전시 | 우편 제출이라 참여 장벽이 큼. 우리는 **무가입 즉시 1문장** + 자동 모더레이션 |
| **The Thoughts Room** | 입력한 생각이 별이 되어 사라지는 개인적 카타르시스(비공개) | 저장·공유·타인과의 연결 없음. 우리는 **같이 보는 벽 + 공감 + 공유 카드** |
| **FutureMe** | 미래의 나에게 편지 예약 발송(비공개/익명 공개 선택) | 긴 편지·예약 중심. 우리는 **지금 이 순간의 한 문장**을 즉시 붙임 |
| **One Million Checkboxes** | 전 세계가 같은 체크박스 100만 개를 실시간 공유 | 재미·참신 위주, 감정·서사 없음. 우리는 **감정·문장·종이 질감** |
| **UNSAID (wall)** | 익명 한 문장 벽, 사람이 사전 검열, `Witness this`로 세는 공감 | 사람 검열로 게시 지연, `Witness` 용어. 우리는 **즉시 게시 + 3회 신고 자동 숨김 + 7개 질문** |
| **Letheca** | 익명 게시판, 48시간 후 소멸, 답글 1개·Ghost Trace | 18+ · 임시 게시 · 사람 냄새 나는 종이 미학 없음 |
| **mySecret** | 비밀 하나 쓰고 남의 비밀 읽기(1:1 교환), 촛불 공감 | 게임적 교환 구조. 우리는 **부담 없는 읽기 + 한 문장 남기기** |
| **SEEN** | 익명 한 문장, 24시간 소멸, 💙 `I feel this`, 3회 신고 자동 제거 | 24시간 소멸·위기 키워드 차단 중심. 우리는 **영구 벽 + 언어·국가 필터 + 공유 카드** |
| **Unsent Letters Wall / RE:MEMO** | 검토 후 게시되는 못 보낸 편지 벽, 특정인 이름으로 찾는 쪽지 | 한 주제(못 보낸 편지)에 갇힘. 우리는 **7개 주제 + 일일 질문** |

### 뽑아낸 UX 패턴 & 차별화 포인트
1. **한 문장 제약(180자)** 은 글쓰기 부담을 낮추고, 스크롤이 빠르며, 공유 이미지에 예쁘게 들어갑니다. 경쟁사 대부분은 "편지" 또는 "비밀"로 길이가 길어집니다.
2. **`Felt this` / 공감**은 좋아요 경쟁이 아니라 조용한 인정입니다. 우리는 하트 + `{n} people felt this` 문구로 이를 유지했습니다.
3. **신고 3회 자동 숨김**은 SEEN 등에서 이미 검증된 가벼운 자가 모더레이션 패턴으로, 무료 정적 사이트에서도 서버 없이(로컬) 또는 DB 트리거(Supabase)로 구현 가능합니다.
4. **시각적 차별화:** 대부분의 경쟁 사이트는 다크 UI·텍스트 리스트·미니멀 앱 스타일. 우리는 **크림빛 면 종이, 인라인 SVG 그레인, 6색 쪽지, 테이프/핀, 살짝 기울어진 4열 메이슨리**로 "실제 벽에 붙은 쪽지"라는 만지고 싶은 감각을 만듭니다.
5. **공유 카드(Story 9:16 / Square 1:1)** 는 대각선 워터마크 없이 하단에만 작게 `ONE LINE, ONE WORLD · yjsong9302.github.io/one-line-one-world`를 넣어 인스타그램 스토리·SNS 유입 고리를 만듭니다.
6. **오늘의 질문(UTC 기준 7개 주제 순환)** 은 전 세계 모든 방문자가 같은 질문을 보게 해 "오늘의 벽" 느낌과 재방문 동기를 줍니다.
7. **다국어(EN 기본 + KO/JA/ES UI, 쪽지는 6개 언어 가능 + 원탭 Google 번역)** 으로 영어권 트래픽과 한국·일본·스페인어권 트래픽을 동시에 잡습니다.
8. **0원 이중 모드:** 설정 없이도 시작 문장 50개로 벽이 완성되어 보이고, Supabase 무료 티어를 켜면 전 세계 공유로 바로 전환됩니다.

---

## 2. SEO 키워드 메모 (영어 우선 · 정성 평가)

> 아래는 검색 결과·경쟁사 포지셔닝에서 관찰한 **키워드 방향**입니다. 정확한 월간 검색량은 이번 조사에서 확인하지 않았으므로 수치를 적지 않았습니다(미확인). 실제 볼륨은 Google Keyword Planner / Search Console에서 확인 필요.

### 영어 (1차 타깃)
- **핵심(head):** `anonymous message wall`, `leave a message to the world`, `one sentence`, `anonymous notes`, `message wall online`
- **감정 롱테일:** `unsent letters to my first love`, `words I never said`, `comfort for a stranger`, `before I die bucket list wishes`, `daily question prompt`, `things I regret saying`, `anonymous confessions without signup`
- **공유/수요:** `share a secret anonymously`, `anonymous confession wall`, `story template one sentence`, `aesthetic sticky note wallpaper quotes`, `note to a stranger`
- **우리의 롱테일 앵글:** `one sentence for the world`, `one line one world`, `pin a note to the wall`, `feel this note`, `read strangers notes`, `free anonymous message wall no signup`, `daily question for everyone`

### 한국어
- `익명 한마디`, `세상에 한마디`, `못 보낸 편지`, `첫사랑에게 하고 싶은 말`, `낯선 이에게 위로 한마디`, `죽기 전에 꼭 하고 싶은 일`, `평생 소원`, `가장 후회하는 일`, `익명 쪽지 벽`, `한 문장 남기기`, `무료 익명 게시판`

### 일본어 / 스페인어
- JA: `匿名 一言`, `世界に一言`, `送れなかった手紙`, `初恋の人に伝えたいこと`, `見知らぬ人へ 慰め`, `死ぬ前にしたいこと`
- ES: `frases anónimas`, `una frase para el mundo`, `carta que nunca envíe`, `palabras para mi primer amor`, `consuelo para un desconocido`, `antes de morir`

### 온페이지 적용 내역
- `<title>`: `ONE LINE, ONE WORLD — Leave one sentence for the world`
- meta description, keywords, canonical, `hreflang`(en/ko/ja/es + x-default), OG/Twitter 카드(`assets/og-image.png` 1200×630), JSON-LD `WebSite`
- H1: `One sentence, left by a stranger.` / 각 언어별 H1·오늘의 질문·7개 주제 문구 번역
- `robots.txt`, `sitemap.xml`, `about.html`(프로젝트 설명·7개 질문 텍스트 포함), `privacy.html`, `terms.html`

---

## 3. 0원 글로벌 동기화 (Supabase Free Tier) 요약

- 브라우저는 공개 `anon` 키로 **PostgREST(REST `fetch`)만** 호출합니다. 별도 SDK·빌드 없음.
- 테이블: `notes`(문장·주제·언어·국가·닉네임·색·익명 `visitor_id`·`hidden`), `reactions`(노트+방문자 UNIQUE), `reports`(노트+사유+방문자 UNIQUE).
- 트리거:
  - `enforce_post_limits()` — 방문자당 30초 쿨다운 + 하루 30개 상한(UTC)
  - `auto_hide_reported_note()` — 신고 3회 누적 시 `hidden = true`
- 뷰: `notes_public` — `hidden = false`만, 좋아요 수(`hearts`) 포함, `visitor_id` 미노출.
- 권한/RLS: `anon`·`authenticated`는 **INSERT(컬럼 지정)** 와 `notes_public` SELECT만. UPDATE/DELETE 권한·정책 없음. `hidden`/`seed`/`id`는 INSERT 컬럼 목록에 없어 위조 불가.
- 요금: 신용카드 불필요. 무료 한도(일반적으로 알려진 범위 — 최신 약관 확인 필요): DB ~500MB, 월 egress ~5GB, MAU ~50k, 활성 프로젝트 2개. 초과 시 과금 대신 일시정지.
- 한계/리스크(솔직하게):
  - 익명 클라이언트 키이므로 결정적 봇 공격에는 취약 → 30초 쿨다운·일일 30개 상한으로 완화. 필요 시 무료 Cloudflare Turnstile 또는 Edge Function 레이트리밋 추가 권장.
  - 트래픽 급증 시 Realtime 대신 페이지 로드 시 1회 SELECT(최대 1000개) 구조라 egress는 가볍습니다.
  - Supabase 무료 프로젝트는 약 1주 비활성 시 일시정지될 수 있음 → 대시보드에서 복원 가능.
  - 신고 악용(서로 다른 `visitor_id`로 3회) 가능성 → 신고는 1방문자 1회 제한, 운영자가 SQL Editor에서 `hidden=false`로 복원 가능.

---

## 4. 다음 단계 제안 (트래픽이 생기면)

1. GitHub 저장소 생성 + Pages 활성화 후 Search Console에 `sitemap.xml` 제출.
2. Supabase 프로젝트 생성 → `schema.sql` 실행 → `config.js`에 URL/anon 키 입력.
3. 반응이 좋으면: 주제별 OG 이미지 추가, `localStorage` 기반 "내가 남긴 문장" 모아보기, 신고 검토용 간단한 운영자 쿼리 모음(`README`에 일부 포함).
4. 수익화는 조용한 선택형 테마 팩(Polaroid · Night Sky · Vintage Air Mail) 또는 승인 후 AdSense 1개 슬롯부터.
