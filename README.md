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

- 기본값은 `data/portfolio.json`(빈 데이터). 화면에서 입력한 값은 브라우저 localStorage(`life-portfolio.v2`)에 저장됩니다.
- 다른 기기와 맞추려면 `/record`에서 JSON을 내보내 `data/portfolio.json`을 교체하거나 불러오기 하세요.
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

## 로그인

첫 화면은 로그인 페이지이고, 로그인해야 대시보드에 들어갈 수 있습니다(`proxy.ts`).
계정은 환경변수로만 설정합니다 — 코드에는 아이디·비밀번호가 없습니다.

```bash
# .env.local (Git에 올라가지 않음)
AUTH_ID=아이디
AUTH_PASSWORD=비밀번호
```

Vercel 배포 시에는 프로젝트 Settings → Environment Variables에 같은 값을 넣으세요. 값이 없으면 아무도 로그인할 수 없습니다.
로그인은 30일 유지되고, 사이드바의 "로그아웃"으로 해제합니다.

## 구조

```
app/(dash)/        개요·저축·투자·집·기록 페이지 (공통 KPI + 탭 레이아웃)
app/login/         아이디·비밀번호 로그인 (server action, httpOnly 쿠키)
app/api/fx/        환율 API
components/        AppShell, 공통 UI, 차트(Recharts)
lib/calc.ts        모든 계산: 적금 만기, 비상금, 수익률·환율효과, 대출 시뮬레이션
lib/store.tsx      상태 + localStorage 저장
lib/types.ts       portfolio.json 스키마
```
