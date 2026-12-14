# ULTRA ZIRO

실제 트레일 러너 **지로(배번 1128)**가 주인공인 2D 사이드스크롤 트레일 러닝 게임입니다.
트랜스제주 코스를 달리고, 장애물을 피하고, 사슴 부스터를 타고, 온라인 랭킹에 기록을 남깁니다.

- 플레이: https://ziro.synology.me/ultra-ziro/
- 코스: 20K / 60K / 100K / 100M
- 온라인 기능: 코스별 랭킹(전체·주간·일간), 고스트 러너, 주간 챌린지, 1:1 대결 링크, 메달·업적·스킨, 완주 카드 공유, QR 초대

## 구조

| 파일 | 설명 |
|---|---|
| `index.html` | 게임 본체. 단일 파일(canvas + 인라인 CSS/JS). 배포되는 파일 그 자체 |
| `src/extension.js` | 온라인 기능 확장 소스. `index.html` 끝부분에 인라인으로 합쳐져 있음 |
| `server/server.js` | 랭킹 API 서버 (Node.js, 의존성 없음) |
| `api.php` | 같은 도메인에서 Node API로 프록시하는 PHP 파일 (Synology 웹서버용) |
| `docs/SUCCESS_PLAN.md` | 게임 성공 전략 문서 |

## 실행

게임만 보려면 `index.html`을 브라우저로 열면 됩니다. 랭킹 등 온라인 기능은 API가 필요합니다.

```bash
# API 서버 (포트 3925, 데이터는 DATA_FILE 경로의 JSON)
DATA_FILE=./data/scores.json node server/server.js

# 정적 서빙 예시
npx serve .
```

### API

- `GET /api/health` — 상태 확인
- `GET /api/rankings?course=20K&period=all|weekly|daily` — 랭킹
- `GET /api/ghost?course=20K` — 1위 고스트
- `GET /api/challenge` — 이번 주 챌린지
- `POST /api/scores` — 기록 등록 `{name, course, time, score, ghost}` (시간·점수 sanity check + IP rate limit)

프런트엔드는 같은 도메인의 `api.php?path=/rankings` 형태로 호출합니다.

## 배포 (현재 운영 방식)

Synology NAS 기준:

1. `index.html`, `api.php` → 웹 루트의 `ultra-ziro/` 폴더
2. `server/server.js` → Docker 컨테이너(Node 22), `127.0.0.1:3925`, 데이터 볼륨에 `scores.json`
3. `api.php`가 `127.0.0.1:3925/api/...`로 프록시

## ChatGPT와 공동 작업하기

이 레포는 ChatGPT(또는 다른 AI)와 함께 고치기 위해 공개했습니다.

### 어디를 고치나

- **게임플레이·그래픽·UI**: `index.html` 하나만 고치면 됩니다. 빌드 과정이 없습니다.
- **온라인 기능**: `src/extension.js`가 원본이고, 배포본은 `index.html`에 합쳐진 상태입니다. 둘 중 하나를 고치면 다른 쪽도 맞춰 주세요.
- **랭킹 서버**: `server/server.js` (의존성 없는 Node http 서버)

### 디자인 규칙 (꼭 지켜 주세요)

1. **기존 디자인을 유지하고 디테일만 다듬습니다.** 리메이크 금지.
2. 동물은 **코드 드로잉**으로, 알아볼 수 있게 디테일하게. 일러스트/이미지 스프라이트를 섞으면 스타일이 깨집니다.
3. 등장·퇴장·탑승 동작은 자연스럽게, 라이더는 진행 방향을 봐야 합니다. 움직임은 부드럽게(dt 기반).
4. **삭제된 것들 — 다시 넣지 마세요**: 용(드래곤), 토끼, 곰, 핀란드 오로라 스킨, HYROX 스킨, 골드 피니셔 스킨.
5. **사슴 부스터**는 핵심 재미입니다: 점프해서 등에 착지하면 약 5초간 타고 달리고, 장애물 무적/파괴, 점수 배율이 붙습니다. 슬라이딩은 타이밍을 넉넉하게(입력 버퍼, 경고 표지판) 유지합니다.
6. 캐릭터는 화면 높이의 약 15%, 왼쪽 20% 위치. 장애물은 미리 보여야 합니다. 아스팔트 도로처럼 보이면 안 됩니다 — 흙길·돌계단·억새·소나무 숲.
7. 주인공은 배번 1128, 검은 캡, 선글라스, 녹색 패턴 티, 검은 베스트(플라스크 2개), 검은 하프 타이츠, 흰-주황 트레일 슈즈.

### 작업 방식 제안

- 한 번에 한 가지씩 고치고, 브라우저에서 직접 플레이해 확인한 뒤 커밋합니다.
- 커밋 메시지는 무엇을 왜 바꿨는지 한국어로 짧게.
- 랭킹 데이터(`scores.json`)와 비밀 정보는 커밋하지 않습니다 (`.gitignore` 참고).
