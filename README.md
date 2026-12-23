# Life Portfolio

저축 · 투자 · 내 집 마련 로드맵을 한눈에 보는 개인 재무 대시보드.
복잡한 가계부 대신 **자산 배분 · 목표 달성률 · 현금흐름**이라는 큰 흐름만 봅니다.

## 실행

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start
```

## 화면

| 경로 | 내용 |
| --- | --- |
| `/` 개요 | 총자산 추이(저축+투자), 자산 배분 도넛, 월 현금흐름, 섹션 요약 |
| `/savings` 저축 | 적금 D-Day 게이지, 비상금 목표(생활비 N개월치) 달성률, 청약 납입 회차 |
| `/investing` 투자 | 계좌 유형(IRP·ISA·연금저축·CMA·일반) 필터, 계좌별 평가액·수익률, 세액공제·납입 한도, IRP 위험자산 70% 체크, 자산군·종목 비중, 환율 효과 |
| `/home` 집 | 목표 대비 시드·대출·부족분, LTV/DSR 대출 시뮬레이터, 이사·독립 타임라인 |
| `/record` 월간 기록 | 월 1회 잔액·시세 입력 → 월별 스냅샷 저장, 투자 계좌 추가·종목 등록/이동, JSON 내보내기/불러오기 |

상단 KPI 카드(총자산 · 저축 · 투자 · 내 집 마련 준비율)는 모든 화면에 고정됩니다.

## 데이터

- 데이터의 원본은 **로그인한 사용자의 Google Drive**에 있는 `LifePortfolio.json`입니다. 서버에는 데이터를 저장하지 않습니다.
  - 처음 로그인하면 `data/portfolio.json`(빈 템플릿)으로 파일을 만듭니다. 드라이브 도입 전 이 브라우저에 입력한 데이터(`life-portfolio.v2`)가 있으면 그걸로 만듭니다.
  - 화면에서 수정하면 1.5초 뒤 자동 저장, 탭을 닫거나 숨길 때도 바로 저장합니다. 탭으로 돌아오면 다른 기기에서 바꾼 내용을 가져옵니다.
  - 브라우저 localStorage(`life-portfolio.v3:<Google 계정 ID>`)는 계정별 캐시입니다. 오프라인일 때 바뀐 내용을 보관했다가 연결되면 올립니다.
  - 두 기기에서 동시에 바꿔 충돌하면 화면 위 안내에서 어느 쪽을 남길지 고릅니다.
- `/record`의 JSON 내보내기/불러오기로 따로 백업·복원할 수 있습니다.
- 환율(USD/KRW)은 `/api/fx`가 open.er-api.com에서 받아 1시간 캐시, 실패 시 마지막 기록 환율을 씁니다.
- **시세 자동 갱신**: 앱을 열 때 · 종목이 바뀔 때 · 1시간마다 보유 종목 현재가를 자동으로 채웁니다(`/api/quotes`).
  - 미국: [Finnhub](https://finnhub.io) 현재가 (무료 요금제)
  - 국내: 공공데이터포털 금융위원회 시세(주식·ETF·ETN) — 최근 거래일 **종가**, 기준일 다음 영업일 오후 1시 이후 갱신
  - 화면의 "시세 · 미국 3분 전 · 국내 12/17 종가" 표시로 기준 시점을 알 수 있고, ↻로 즉시 갱신
- **종목 검색**: 월간 기록에서 "삼성전자", "360750", "QQQ", "apple"로 검색해 고르면 코드·이름·시장·자산군·현재가가 채워집니다(`/api/symbols`).
- 시세 출처는 `lib/server/marketData.ts`에 모여 있어 유료 데이터·증권사 API로 바꿀 때 이 파일만 교체하면 됩니다.

### 시세 API 키 (`.env.local`, Vercel 환경변수)

```bash
FINNHUB_API_KEY=...   # finnhub.io 무료 가입
DATA_GO_KR_KEY=...    # 공공데이터포털 "일반 인증키"
```

공공데이터는 [금융위원회_주식시세정보](https://www.data.go.kr/data/15094808/openapi.do)와 [금융위원회_증권상품시세정보](https://www.data.go.kr/data/15094806/openapi.do) **둘 다** 활용신청해야 합니다.

## 로그인 (Google)

첫 화면은 로그인 페이지이고, Google로 로그인해야 대시보드에 들어갈 수 있습니다(`proxy.ts`).
권한은 `drive.file`만 요청하므로 앱은 **자기가 만든 파일만** 볼 수 있고, 사용자의 다른 드라이브 파일에는 접근하지 않습니다.

### Google Cloud 설정

1. [Google Cloud Console](https://console.cloud.google.com/)에서 프로젝트를 만들고 **API 및 서비스 → 라이브러리 → Google Drive API**를 사용 설정합니다.
2. **OAuth 동의 화면**: 앱 이름·지원 이메일을 넣고, 범위에 `openid`, `email`, `profile`, `.../auth/drive.file`을 추가합니다.
   - "테스트" 상태에서는 테스트 사용자로 등록한 계정(최대 100명)만 로그인할 수 있습니다. 누구나 쓰게 하려면 "프로덕션"으로 게시하세요.
3. **사용자 인증 정보 → OAuth 클라이언트 ID**(웹 애플리케이션)를 만들고 **승인된 리디렉션 URI**에 다음을 추가합니다.
   - `http://localhost:3000/auth/callback`
   - `https://<배포 도메인>/auth/callback`

### 환경변수 (`.env.local`, Vercel 환경변수)

```bash
GOOGLE_CLIENT_ID=...apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=...
SESSION_SECRET=...        # openssl rand -base64 32
ALLOWED_EMAILS=           # (선택) a@gmail.com,b@gmail.com — 비우면 모든 계정 허용
APP_URL=                  # (선택) 프록시 뒤라 요청 주소가 다를 때만
```

세션은 서버 DB 없이 AES-GCM으로 암호화한 httpOnly 쿠키(`lp_session`)에 들어 있고 30일 유지됩니다.
Google 액세스 토큰은 서버(`/api/drive`)에서만 쓰고 만료되면 자동으로 갱신하므로 브라우저 코드에는 노출되지 않습니다.
`SESSION_SECRET`을 바꾸면 모든 사용자가 다시 로그인해야 합니다.

## 구조

```
app/(dash)/        개요·저축·투자·집·기록 페이지 (공통 KPI + 탭 레이아웃)
app/login/         Google 로그인 화면
app/auth/          Google OAuth 시작(/auth/google)·콜백(/auth/callback)
app/api/drive/     로그인한 사용자의 Google Drive LifePortfolio.json 읽기/쓰기
app/api/fx/        환율 API
components/        AppShell, 공통 UI, 동기화 상태(SyncStatus), 차트(Recharts)
lib/calc.ts        모든 계산: 적금 만기, 비상금, 수익률·환율효과, 대출 시뮬레이션
lib/session.ts     암호화 세션 쿠키
lib/server/google.ts  Google OAuth · Drive API
lib/store.tsx      상태 + Google Drive 동기화(localStorage 캐시)
lib/types.ts       portfolio.json 스키마
```
