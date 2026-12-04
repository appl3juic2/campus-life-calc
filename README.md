# 캠퍼스 계산기 — 대학생·자취생 3종 계산기

GitHub Pages로 배포하는 정적 웹앱. 빌드 없음, 서버 없음, 입력값 전송 없음.

- 라이브: https://appl3juic2.github.io/campus-life-calc/
- 저장소: https://github.com/appl3juic2/campus-life-calc

## 구성

| 탭 | 내용 | 근거 |
|---|---|---|
| ① 국가장학금 | 2027년 5구간(가~마) 개편 기준 예상 지원금·자부담 | 한국장학재단 구간 개편 안내(2026-11-23), 2027 지원금액 FAQ |
| ② 원룸 실월세 | 월세+관리비+전기·가스·수도+인터넷+대출이자−청년월세 | 국토교통부 청년월세 지원사업 시행지침(2026) |
| ③ 알바 주휴수당 | 주휴수당·주급·월급·4대보험/3.3% 공제 후 실수령액 | 근로기준법 §18③·§55, 2026 최저시급 10,320원 |

## 파일

```
index.html          한 페이지 (탭 3개)
assets/style.css    다크 모바일 퍼스트 스타일
assets/app.js       계산 로직 + 복사/공유 + 탭
assets/icon.svg     파비콘
og.png              공유 카드 (1200x630)
tools/make_og.py    og.png 생성 스크립트
```

## 수익화 자리

- 쿠팡 파트너스(`AF7326873`) 카드 2종 + 무제소품 스마트스토어 링크: `index.html`의 `products` 섹션. 공정위 문구 포함.
- 애드센스/애드핏: `index.html`의 `<div class="ad-slot" id="ad-slot-infeed" hidden>` 주석 참고 — `hidden`을 지우고 광고 스크립트를 넣으면 됨.

## 배포

`main` 브랜치 루트 → GitHub Pages. `.nojekyll` 포함(정적 파일 그대로 서빙).

```bash
git add -A && git commit -m "..." && git push origin main
```

## 값 갱신 시

- 2027학년도 경곗값이 한국장학재단에서 공표되면 `assets/app.js`의 `MEDIAN_2027`·`CUT`을 실제 경곗값으로 교체.
- 2027 최저시급(10,700원)은 이미 칩 버튼에 반영. 2028년 최저시급 확정 시 `data-wage` 값 추가.
- 청년월세 2027년 모집 일정이 나오면 `index.html` ② 탭 근거 문구 갱신.
